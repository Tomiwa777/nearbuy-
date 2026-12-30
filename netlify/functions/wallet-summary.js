const { response, method, body, verifySeller } = require('./_shared');
exports.handler = async event => {
 if (!method(event,'POST')) return response(405,{status:false,message:'Method not allowed'});
 try { const {store,seller}=await verifySeller(body(event)); const id=seller.sellerId||seller.id;
  const [bal,bank,tx,withdrawals,orders]=await Promise.all([
   store.collection('walletBalances').doc(id).get(),store.collection('vendorBankAccounts').doc(id).get(),
   store.collection('walletTransactions').where('sellerId','==',id).limit(50).get(),store.collection('withdrawalRequests').where('sellerId','==',id).limit(50).get(),
   store.collection('orders').where('sellerId','==',id).get()
  ]);
  let pendingEarnings=0; orders.forEach(d=>{const o=d.data(); if(String(o.paymentStatus||o.payment_status||'').toLowerCase().includes('paid') && String(o.status||'').toLowerCase()==='completed' && !o.earningsReleased) pendingEarnings+=Number(o.sellerSubtotal||o.subtotal||0)});
  const transactions=tx.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const requests=withdrawals.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  return response(200,{status:true,data:{availableBalance:Number(bal.data()?.availableBalance||0),pendingEarnings,bankAccount:bank.exists?bank.data():null,transactions,withdrawals:requests}});
 } catch(e){return response(401,{status:false,message:e.message||'Unable to load wallet.'})}
};
