const { response, method, body, verifySeller, admin } = require('./_shared');
exports.handler = async event => {
 if (!method(event,'POST')) return response(405,{status:false,message:'Method not allowed'});
 try {const input=body(event);const {store,seller}=await verifySeller(input);const id=seller.sellerId||seller.id;const amount=Number(input.amount);
  if(!Number.isInteger(amount)||amount<1000) return response(400,{status:false,message:'Minimum withdrawal is ₦1,000.'});
  const bank=await store.collection('vendorBankAccounts').doc(id).get();if(!bank.exists)return response(400,{status:false,message:'Save bank details before requesting a withdrawal.'});
  const balanceRef=store.collection('walletBalances').doc(id);const reqRef=store.collection('withdrawalRequests').doc();
  await store.runTransaction(async t=>{const snap=await t.get(balanceRef);const available=Number(snap.data()?.availableBalance||0);if(available<amount)throw new Error('Insufficient available wallet balance.');t.set(balanceRef,{availableBalance:available-amount,updatedAt:new Date().toISOString()},{merge:true});t.set(reqRef,{sellerId:id,amount,status:'pending_review',bankAccount:bank.data(),createdAt:new Date().toISOString()});t.set(store.collection('walletTransactions').doc(),{sellerId:id,amount,type:'withdrawal_reserve',status:'posted',description:'Withdrawal amount reserved',createdAt:new Date().toISOString(),withdrawalRequestId:reqRef.id});});
  return response(200,{status:true,data:{requestId:reqRef.id}});
 }catch(e){return response(400,{status:false,message:e.message||'Unable to request withdrawal.'})}
};
