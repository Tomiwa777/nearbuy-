const crypto = require('crypto');
const { response, db, sendEmail, escapeHtml } = require('./_shared');
exports.handler = async event => {
  if (event.httpMethod !== 'POST') return response(405, { status: false, message: 'Method not allowed' });
  try {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return response(500, { status: false, message: 'Paystack is not configured.' });
    const signature = event.headers['x-paystack-signature'] || event.headers['X-Paystack-Signature'];
    const digest = crypto.createHmac('sha512', secret).update(event.body || '').digest('hex');
    if (!signature || signature.length !== digest.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest))) return response(401, { status: false, message: 'Invalid webhook signature.' });
    const payload = JSON.parse(event.body || '{}');
    if (payload.event === 'charge.success' && payload.data?.reference) {
      const store = db(); const ref = String(payload.data.reference);
      const attemptRef = store.collection('paymentAttempts').doc(ref);
      const snap = await attemptRef.get();
      const existing = snap.exists ? snap.data() : {};
      await attemptRef.set({ status: 'success', verifiedAt: existing.verifiedAt || new Date().toISOString(), webhookEvent: payload.event }, { merge: true });
      const email = String(existing.email || payload.data.customer?.email || '').trim().toLowerCase();
      if (email && !existing.emailConfirmationSent) {
        const amount = (Number(payload.data.amount || 0) / 100).toLocaleString('en-NG', { style: 'currency', currency: payload.data.currency || 'NGN' });
        const sent = await sendEmail({ to: email, subject: 'Payment received — NEARBUY', text: `Your payment of ${amount} was confirmed. Reference: ${ref}.`, html: `<p>Hello ${escapeHtml(existing.userName || 'Customer')},</p><p>Your payment of <strong>${escapeHtml(amount)}</strong> has been confirmed.</p><p>Reference: ${escapeHtml(ref)}</p><p>Thank you for shopping with NEARBUY.</p>` });
        if (sent.sent) await attemptRef.set({ emailConfirmationSent: true, emailConfirmationSentAt: new Date().toISOString() }, { merge: true });
        if (process.env.ADMIN_NOTIFICATION_EMAIL) await sendEmail({ to: process.env.ADMIN_NOTIFICATION_EMAIL, subject: 'NEARBUY payment received', text: `Payment email: ${email}; amount: ${amount}; reference: ${ref}; status: success.`, html: `<p><strong>Payment confirmed</strong></p><p>Customer email: ${escapeHtml(email)}</p><p>Amount: ${escapeHtml(amount)}</p><p>Reference: ${escapeHtml(ref)}</p>` });
      }
    }
    return response(200, { status: true, received: true });
  } catch (e) { console.error(e); return response(500, { status: false, message: 'Webhook processing failed.' }); }
};
