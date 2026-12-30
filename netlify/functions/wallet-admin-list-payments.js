const { response, method, db, requireAdmin } = require('./_shared');
exports.handler = async event => {
  if (!method(event, 'GET')) return response(405, { status: false, message: 'Method not allowed' });
  if (!requireAdmin(event)) return response(401, { status: false, message: 'Unauthorized' });
  try {
    const snap = await db().collection('paymentAttempts').orderBy('createdAt', 'desc').limit(200).get();
    const payments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    return response(200, { status: true, data: { payments } });
  } catch (e) { console.error(e); return response(500, { status: false, message: 'Unable to load payment records.' }); }
};
