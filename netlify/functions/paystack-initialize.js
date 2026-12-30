const { response, method, body, db, paystackHeaders } = require('./_shared');
exports.handler = async event => {
  if (!method(event, 'POST')) return response(405, { status: false, message: 'Method not allowed' });
  try {
    const input = body(event);
    if (!input.email || !Array.isArray(input.items) || !input.items.length) return response(400, { status: false, message: 'Email and cart items are required.' });
    const store = db();
    let subtotal = 0, quantity = 0;
    const items = [];
    for (const item of input.items) {
      const productId = String(item.productId || item.id || '');
      if (!productId) return response(400, { status: false, message: 'A cart item is missing its product ID.' });
      const snap = await store.collection('products').doc(productId).get();
      if (!snap.exists) return response(400, { status: false, message: `Product ${productId} was not found.` });
      const p = snap.data(); const qty = Math.max(1, Math.floor(Number(item.qty || 1))); const price = Number(p.price);
      if (!Number.isFinite(price) || price < 0) return response(400, { status: false, message: 'Invalid product price.' });
      subtotal += price * qty; quantity += qty;
      items.push({ productId, name: p.name || item.name || 'Product', price, qty, sellerId: p.sellerId || item.sellerId || '' });
    }
    const serviceFee = quantity * 100;
    const delivery = input.state === 'Lagos' ? 1500 : 3500;
    const total = subtotal + serviceFee + delivery;
    const responseFromPaystack = await fetch('https://api.paystack.co/transaction/initialize', { method: 'POST', headers: paystackHeaders(), body: JSON.stringify({ email: input.email, amount: Math.round(total * 100), currency: 'NGN', callback_url: `${process.env.URL || ''}/?payment=return`, metadata: { orderId: input.orderId || '', userPhone: input.userPhone || '', userName: input.userName || '', state: input.state || '', lga: input.lga || '', address: input.address || '', note: input.note || '', items, subtotal, serviceFee, delivery, total } }) });
    const result = await responseFromPaystack.json();
    if (!responseFromPaystack.ok || !result.status) return response(502, { status: false, message: result.message || 'Paystack could not initialize payment.' });
    await store.collection('paymentAttempts').doc(result.data.reference).set({ reference: result.data.reference, email: input.email.trim().toLowerCase(), userName: input.userName || '', userPhone: input.userPhone || '', orderId: input.orderId || '', items, subtotal, serviceFee, delivery, total, currency: 'NGN', status: 'initialized', emailConfirmationSent: false, createdAt: new Date().toISOString() });
    return response(200, { status: true, data: result.data, authorization_url: result.data.authorization_url, reference: result.data.reference });
  } catch (e) { console.error(e); return response(500, { status: false, message: e.message || 'Payment initialization failed.' }); }
};
