const { response, method, db, paystackHeaders, sendEmail, escapeHtml } = require('./_shared');
exports.handler = async event => {
  if (!method(event, 'GET')) return response(405, { status: false, message: 'Method not allowed' });
  try {
    const reference = event.queryStringParameters?.reference;
    if (!reference) return response(400, { status: false, message: 'Payment reference is required.' });
    const store = db();
    const attemptRef = store.collection('paymentAttempts').doc(reference);
    const attempt = await attemptRef.get();
    if (!attempt.exists) return response(404, { status: false, message: 'Payment attempt not found.' });
    const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: paystackHeaders() });
    const result = await r.json();
    if (!r.ok || !result.status || result.data.status !== 'success') return response(400, { status: false, message: result.message || 'Payment is not confirmed.' });
    if (Number(result.data.amount) !== Math.round(Number(attempt.data().total) * 100)) return response(400, { status: false, message: 'Verified payment amount does not match order total.' });
    const existing = attempt.data();
    await attemptRef.set({ status: 'success', verifiedAt: existing.verifiedAt || new Date().toISOString(), paystackStatus: result.data.status, customerEmail: existing.email }, { merge: true });
    if (!existing.emailConfirmationSent) {
      const email = String(existing.email || result.data.customer?.email || '').trim().toLowerCase();
      const amount = (Number(result.data.amount) / 100).toLocaleString('en-NG', { style: 'currency', currency: 'NGN' });
      if (email) {
        const sent = await sendEmail({ to: email, subject: 'Payment received — NEARBUY', text: `Your payment of ${amount} was confirmed. Reference: ${reference}.`, html: `<p>Hello ${escapeHtml(existing.userName || 'Customer')},</p><p>Your payment of <strong>${escapeHtml(amount)}</strong> has been confirmed.</p><p>Reference: ${escapeHtml(reference)}</p><p>Thank you for shopping with NEARBUY.</p>` });
        if (sent.sent) await attemptRef.set({ emailConfirmationSent: true, emailConfirmationSentAt: new Date().toISOString() }, { merge: true });
        const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
        if (adminEmail) await sendEmail({ to: adminEmail, subject: 'NEARBUY payment received', text: `Payment email: ${email}; amount: ${amount}; reference: ${reference}; status: success.`, html: `<p><strong>Payment confirmed</strong></p><p>Customer email: ${escapeHtml(email)}</p><p>Amount: ${escapeHtml(amount)}</p><p>Reference: ${escapeHtml(reference)}</p>` });
      }
    }
    return response(200, { status: true, data: { reference, status: 'success', amount: result.data.amount, currency: result.data.currency, metadata: result.data.metadata } });
  } catch (e) { console.error(e); return response(500, { status: false, message: e.message || 'Payment verification failed.' }); }
};
