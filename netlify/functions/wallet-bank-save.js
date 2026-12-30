const { response, method, body, verifySeller } = require('./_shared');
exports.handler = async event => {
 if (!method(event,'POST')) return response(405,{status:false,message:'Method not allowed'});
 try { const input=body(event); const {store,seller}=await verifySeller(input); const id=seller.sellerId||seller.id;
  if(!input.accountName?.trim()||!input.bankName?.trim()||!/^\d{10}$/.test(String(input.accountNumber||''))) return response(400,{status:false,message:'Enter account name, bank name and a valid 10-digit account number.'});
  await store.collection('vendorBankAccounts').doc(id).set({sellerId:id,accountName:input.accountName.trim(),bankName:input.bankName.trim(),accountNumber:input.accountNumber,updatedAt:new Date().toISOString()},{merge:true});
  return response(200,{status:true,data:{saved:true}});
 }catch(e){return response(401,{status:false,message:e.message||'Unable to save bank details.'})}
};
