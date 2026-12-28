
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";
const amount = 105000;
function key() {
  const value = process.env.PAYSTACK_SECRET_KEY?.trim();
  return process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "bvns-paystack-test" &&
    value?.startsWith("sk_test_") ? value : null;
}
function screen(title: string, info: string, start = false) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BVNS Kenya | Test checkout</title>
  <style>body{font:16px/1.6 system-ui;color:#14223a;background:#f5f6f8;margin:0}main{background:white;margin:6vh auto;padding:30px;max-width:460px;border-radius:16px}b{color:#cf1104;font-size:22px}small{float:right;background:#fff4d7;padding:5px 10px;border-radius:6px}button{background:#ce1409;color:white;border:none;padding:15px;width:100%;border-radius:9px;font:bold 16px system-ui}h1{font-size:24px}hr{border:1px solid #eee}</style>
  <main><b>BVNS Kenya</b><small>TEST MODE</small><h1>${title}</h1><p>${info}</p><hr><p>USB-C multiport hub × 3 <strong style="float:right">KSh 1,050</strong></p>
  ${start ? `<div id="wallet"></div><p id="msg" role="status"></p>
<script src="https://pay.google.com/gp/p/js/pay.js"></script>
<script>
const client=new google.payments.api.PaymentsClient({environment:"TEST"});
const msg=document.getElementById("msg");
const request={apiVersion:2,apiVersionMinor:0,merchantInfo:{merchantName:"BVNS Kenya · Beverion Systems",merchantId:"BCR2DN6D7W563G24"},
transactionInfo:{countryCode:"KE",currencyCode:"KES",totalPriceStatus:"FINAL",totalPrice:"1050.00"},
allowedPaymentMethods:[{type:"CARD",parameters:{allowedAuthMethods:["CRYPTOGRAM_3DS","PAN_ONLY"],allowedCardNetworks:["VISA","MASTERCARD"],billingAddressRequired:true,billingAddressParameters:{format:"FULL",phoneNumberRequired:false},assuranceDetailsRequired:true},tokenizationSpecification:{type:"PAYMENT_GATEWAY",parameters:{gateway:"paystack",gatewayMerchantId:"2163936"}}}]};
const wallet=document.getElementById("wallet");
function authenticate(result){
  const receipt=location.pathname+"?reference="+encodeURIComponent(result.reference);
  history.replaceState(null,"",receipt);
  wallet.hidden=true;
  const button=document.createElement("button");
  button.textContent="Continue to bank verification";
  msg.before(button);
  msg.textContent="BVNS will show your receipt automatically after verification.";
  let bank;
  button.onclick=()=>{
    if(bank && !bank.closed){bank.focus();return;}
    bank=window.open("about:blank","_blank","popup,width=520,height=700");
    if(!bank){msg.textContent="Allow pop-ups for this checkout, then continue.";return;}
    bank.opener=null;
    bank.location.replace(result.redirectUrl);
    msg.textContent="Waiting for Paystack confirmation…";
  };
  const deadline=Date.now()+300000;
  async function check(){
    try{
      const response=await fetch(receipt+"&poll=1",{cache:"no-store",signal:AbortSignal.timeout(10000)});
      const state=await response.json();
      if(response.ok && (state.verified || state.failed)){
        if(bank && !bank.closed) bank.close();
        location.replace(receipt);
        return;
      }
    }catch{}
    if(Date.now()<deadline) setTimeout(check,3000);
    else {button.hidden=true;msg.textContent="Confirmation pending. Refresh to check this payment before trying again.";}
  }
  setTimeout(check,3000);
}
async function start(){
if(wallet.hidden) return;
wallet.hidden=true;
try{
const paymentObject=await client.loadPaymentData(request);
msg.textContent="Verifying test payment…";
const res=await fetch(location.pathname,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({paymentObject})});
const result=await res.json();
if(result.redirectUrl) authenticate(result);
else if(result.reference) location.assign(location.pathname+"?reference="+encodeURIComponent(result.reference));
else if(result.failed) msg.textContent="Paystack returned failed. No order created.";
else msg.textContent="Paystack did not confirm the Google Pay test. No order created.";
if(!result.reference) wallet.hidden=false;
}catch(e){wallet.hidden=false;msg.textContent=e.statusMessage||e.statusCode||"Google Pay test did not finish."}
}
document.getElementById("wallet").appendChild(client.createButton({buttonType:"pay",onClick:start}));
</script>` : ''}
  <p>No real charge or delivery. This test does not create a store order.</p></main></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'self'; script-src 'self' 'unsafe-inline' https://pay.google.com https://*.gstatic.com; style-src 'unsafe-inline' https:; img-src https: data:; frame-src https://pay.google.com https://*.google.com; connect-src 'self' https://*.google.com; frame-ancestors 'none'; base-uri 'none'"}});
}
export async function GET(req: Request) {
  const secret = key();
  if (!secret) return new Response("Preview test configuration unavailable",{status:403});
  const ref = new URL(req.url).searchParams.get("reference");
  if (!ref) return screen("Test checkout","Google Pay via Paystack",true);
  if (!/^bvnstest-[a-f0-9-]{36}$/.test(ref)) return new Response("Invalid test reference",{status:400});
  const res = await fetch("https://api.paystack.co/transaction/verify/"+ref,{headers:{Authorization:"Bearer "+secret},cache:"no-store"});
  const tx = (await res.json()).data;
  const valid=res.ok && tx?.domain==="test" && tx.reference===ref && tx.amount===amount && tx.currency==="KES";
  if(new URL(req.url).searchParams.has("poll"))
    return Response.json({verified:valid && tx.status==="success",failed:valid && tx.status==="failed"},{headers:{"Cache-Control":"no-store"}});
  if (!valid || tx.status!=="success")
    return screen("Test payment not verified","Paystack has not confirmed a successful test payment.");
  return screen("Test payment successful","Verified by Paystack · "+(tx.channel==="google_pay"?"Google Pay":tx.channel==="card"?"Card":"Test transaction")+" · "+ref.slice(-8));
}
export async function POST(req: Request) {
  const secret=key();
  if (!secret || req.headers.get("origin")!=="https://"+req.headers.get("host") || req.headers.get("content-type")!=="application/json") return new Response(null,{status:403});
  const {paymentObject}=await req.json();
  if(paymentObject?.paymentMethodData?.tokenizationData?.type!=="PAYMENT_GATEWAY") return Response.json({error:true},{status:400});
  const reference="bvnstest-"+randomUUID();
  const headers={Authorization:"Bearer "+secret,"Content-Type":"application/json"};
  const call=async(path:string,body:object)=>fetch("https://api.paystack.co/"+path,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(15000)});
  const init=await call("transaction/initialize",{amount,email:"bvns-test@example.com",currency:"KES",channels:["card","google_pay"],callback_url:new URL("/api/checkout",req.url).href,reference});
  if(!init.ok || !(await init.json()).status) return Response.json({error:true},{status:502});
  const charge=await call("google-pay/charge",{reference,paymentObject});
  const result=await charge.json();
  if(result.status==="failed") return Response.json({failed:true},{status:422});
  if(!charge.ok) return Response.json({error:true},{status:502});
  if(result.status==="auth"){
    const url=new URL(result.data?.redirectUrl || "/", "https://invalid.invalid");
    if(url.origin!=="https://standard.paystack.co" || !url.pathname.startsWith("/charge/auth/") || url.username || url.password)
      return Response.json({error:true},{status:502});
    return Response.json({reference,redirectUrl:url.href},{headers:{"Cache-Control":"no-store"}});
  }
  if(result.status!=="success") return Response.json({error:true},{status:502});
  return Response.json({reference});
}
