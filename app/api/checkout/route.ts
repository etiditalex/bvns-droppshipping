import { initializePaystack } from "@/lib/paystack";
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
  ${start ? '<form method="post"><button>Continue to Paystack</button></form>' : ''}
  <p>No real charge or delivery. This test does not create a store order.</p></main></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
export async function GET(req: Request) {
  const secret = key();
  if (!secret) return new Response("Preview test configuration unavailable",{status:403});
  const ref = new URL(req.url).searchParams.get("reference");
  if (!ref) return screen("Test checkout","Choose Google Pay if offered by Paystack.",true);
  if (!/^bvnstest-[a-f0-9-]{36}$/.test(ref)) return new Response("Invalid test reference",{status:400});
  const res = await fetch("https://api.paystack.co/transaction/verify/"+ref,{headers:{Authorization:"Bearer "+secret},cache:"no-store"});
  const tx = (await res.json()).data;
  if (!res.ok || tx?.domain!=="test" || tx.reference!==ref || tx.status!=="success" || tx.amount!==amount || tx.currency!=="KES")
    return screen("Test payment not verified","Paystack has not confirmed a successful test payment.");
  return screen("Test payment successful","Verified by Paystack · "+(tx.channel==="google_pay"?"Google Pay":tx.channel==="card"?"Card":"Test transaction")+" · "+ref.slice(-8));
}
export async function POST(req: Request) {
  const url = new URL(req.url);
  if (!key() || req.headers.get("origin")!=="https://"+req.headers.get("host") || !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))
    return new Response("Test form only",{status:403});
  const result = await initializePaystack({email:"bvns-test@example.com",amountSubunit:amount,reference:"bvnstest-"+randomUUID(),callbackUrl:"https://"+req.headers.get("host")+url.pathname,metadata:{purpose:"BVNS test only - no fulfilment"}});
  if (!result) return screen("Test checkout unavailable","Paystack did not initialize the test transaction.");
  return Response.redirect(result.authorizationUrl,303);
}
