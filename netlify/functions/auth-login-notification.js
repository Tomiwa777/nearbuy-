const { response, method, body, db, sendEmail, escapeHtml } = require('./_shared');
exports.handler = async event => {
  if (!method(event, 'POST')) return response(405, { status: false, message: 'Method not allowed' });
  try {
    const input = body(event);
    const email = String(input.email || '').trim().toLowerCase();
    const phone = String(input.phone || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response(400, { status: false, message: 'A valid email address is required.' });
    const now = new Date().toISOString();
    const store = db();
    await store.collection('loginEvents').add({ email, phone, createdAt: now, source: 'nearbuy-web' });
    const when = new Date(now).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' });
    const customer = await sendEmail({
      to: email,
      subject: 'Sign-in notification — NEARBUY',
      text: `A sign-in was recorded for your NEARBUY account at ${when}. If this was not you, please contact NEARBUY support.`,
      html: `<p>Hello,</p><p>A sign-in was recorded for your NEARBUY account at <strong>${escapeHtml(when)}</strong>.</p><p>If this was not you, please contact NEARBUY support.</p><p>— NEARBUY</p>`
    });
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
    if (adminEmail) await sendEmail({ to: adminEmail, subject: 'NEARBUY user sign-in', text: `Sign-in email: ${email}; phone: ${phone || 'not provided'}; time: ${when}.`, html: `<p><strong>User sign-in</strong></p><p>Email: ${escapeHtml(email)}</p><p>Phone: ${escapeHtml(phone || 'not provided')}</p><p>Time: ${escapeHtml(when)}</p>` });
    return response(200, { status: true, emailSent: customer.sent, message: customer.sent ? 'Sign-in email sent.' : 'Sign-in recorded. Email service needs configuration.' });
  } catch (e) { console.error(e); return response(500, { status: false, message: 'Unable to record sign-in.' }); }
};
