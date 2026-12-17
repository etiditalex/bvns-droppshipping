import { readCopyToken } from "@/lib/email/copy-code";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export async function POST(req: Request) {
  const token =
    req.headers.get("content-type") === "application/json"
      ? await req.json().catch(() => null)
      : null;
  const result = readCopyToken(token);
  return Response.json(result, { headers, status: result ? 200 : 400 });
}

// Isolate the fragment from storefront scripts, analytics and navigation.
export function GET() {
  return new Response(
    `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Copy verification code | BVNS</title>
<style>
body{margin:0;min-height:100svh;display:grid;place-items:center;font:16px/1.5 Arial,sans-serif;color:#182721}
main{margin:16px;padding:28px;background:#f1f6f4;border-radius:16px;max-width:340px}
h1{font-size:20px;font-weight:500}img{display:block}
input{font:30px monospace;letter-spacing:.25em;width:7em;border:0;padding:10px 6px 10px 14px;background:white;border-radius:8px;color:#151321;text-align:center;user-select:all}
button{display:block;background:#097a4c;font:bold 16px Arial;color:white;border:0;border-radius:30px;padding:14px 36px;margin-top:20px;cursor:pointer}
p{font-size:14px;margin-bottom:0}
</style></head><body><main>
<img src="/brand/bvns-logo.jpg" alt="BVNS" width="110">
<h1>Verification code</h1>
<div hidden id="controls"><input readonly aria-label="Verification code"><button>Copy code</button></div>
<p role="status">Opening your code...</p></main>
<script>
const token=location.hash.slice(1);
history.replaceState(null,"",location.pathname);
const field=document.querySelector("input"),button=document.querySelector("button"),statusText=document.querySelector("p"),controls=document.querySelector("#controls");
function clearCode(){
 field.value=""; controls.hidden=true;
 statusText.textContent="This link is unavailable or expired. Return to BVNS to request another code.";
}
async function copy(manual){
 if(!field.value)return;
 try{
 await navigator.clipboard.writeText(field.value);
 if(!field.value)return;
 button.textContent="Copied!";
 statusText.textContent="Return to the BVNS sign-in window and paste the code. Never share it.";
 }catch{
 if(manual){field.focus();field.select()}
 statusText.textContent=manual?"Select Copy on your device, then paste the code into BVNS.":"Tap Copy code, then return to BVNS to paste it.";
 }
}
button.onclick=()=>copy(true);
field.onclick=()=>field.select();
fetch("/copy-code",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(token)})
.then(r=>r.json()).then(data=>{
 if(!data)return clearCode();
 field.value=data.code;controls.hidden=false;setTimeout(clearCode,data.remaining);
 copy(false);
}).catch(()=>{statusText.textContent="Could not load the code. Copy the six digits from your email."});
window.addEventListener("pagehide",clearCode);
</script></body></html>`,
    { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
  );
}
