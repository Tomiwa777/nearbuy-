const admin = require('firebase-admin');
const crypto = require('crypto');

function db() {
  if (!admin.apps.length) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    let privateKey = process.env.FIREBASE_PRIVATE_KEY;
    if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin environment variables are missing.');
    privateKey = privateKey.replace(/\\n/g, '\n');
    admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }) });
  }
  return admin.firestore();
}
function response(statusCode, body) { return { statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) }; }
function method(event, expected) { return event.httpMethod === expected; }
function body(event) { try { return JSON.parse(event.body || '{}'); } catch { return {}; } }
function requireAdmin(event) {
  const expected = process.env.NEARBUY_WALLET_ADMIN_TOKEN;
  return !!expected && event.headers?.authorization === `Bearer ${expected}`;
}
function paystackHeaders() { if (!process.env.PAYSTACK_SECRET_KEY) throw new Error('Paystack is not configured.'); return { authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'content-type': 'application/json' }; }
async function sendEmail({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from || !to) {
    console.warn('Email not sent: set RESEND_API_KEY, EMAIL_FROM, and recipient email.');
    return { sent: false, reason: 'email_not_configured' };
  }
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, text: text || subject })
  });
  const data = await result.json().catch(() => ({}));
  if (!result.ok) {
    console.error('Email provider error:', data);
    return { sent: false, reason: 'provider_error' };
  }
  return { sent: true, id: data.id || null };
}
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function safeAmount(n) { return Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n) * 100) : 0; }
function normalizePhone(v) { return String(v || '').replace(/\D/g, '').slice(-15); }
async function verifySeller(data) {
  if (!data.sellerId || !data.phone || !/^\d{4}$/.test(String(data.pin || ''))) throw new Error('Seller ID, registered phone and 4-digit PIN are required.');
  const store = db();
  const snap = await store.collection('sellers').get();
  let seller = null;
  snap.forEach(doc => { const x = doc.data(); if (!seller && (doc.id === data.sellerId || x.sellerId === data.sellerId) && normalizePhone(x.phone) === normalizePhone(data.phone)) seller = { id: doc.id, ...x }; });
  if (!seller) throw new Error('Seller credentials were not accepted.');
  const hash = crypto.createHash('sha256').update(String(data.pin)).digest('hex');
  const stored = String(seller.pinHash || seller.pin_hash || seller.pin || '');
  if (stored !== hash && stored !== String(data.pin)) throw new Error('Seller credentials were not accepted.');
  return { store, seller };
}
module.exports = { admin, db, response, method, body, requireAdmin, paystackHeaders, safeAmount, verifySeller, sendEmail, escapeHtml };
