/* Run with node scripts/test-supplier-search.cjs. No network or database required. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
function load(filename) {
  const module = { exports: {} };
  const resolve = (id) => {
    if (id === "server-only") return {};
    if (id.startsWith("@/")) return load(path.join(root, id.slice(2)));
    if (id.startsWith(".")) return load(path.resolve(path.dirname(filename), id));
    return require(id);
  };
  const js = ts.transpile(fs.readFileSync(filename + ".ts", "utf8"), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  });
  new Function("exports", "require", "fetch", "process", js)(module.exports, resolve, fakeFetch, { env });
  return module.exports;
}
const crypto=require("node:crypto");
const env={EBAY_ENVIRONMENT:"sandbox",EBAY_CLIENT_ID:"test",EBAY_CLIENT_SECRET:"test",
 EBAY_NOTIFICATION_ENDPOINT:"https://bvns.co.ke/api/ebay/notifications",EBAY_VERIFICATION_TOKEN:"z".repeat(64)};
const {privateKey,publicKey}=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
let calls=0;
async function fakeFetch(url){
 if(url.endsWith("/oauth2/token"))return Response.json({access_token:"dummy",expires_in:7200});
 if(url.endsWith("/compact"))return Response.json({digest:"SHA-256",key:publicKey.export({format:"pem",type:"spki"}).replace(/\n/g,"")});
 if(url.endsWith("/escaped"))return Response.json({digest:"SHA-256",key:publicKey.export({format:"pem",type:"spki"}).replace(/\n/g,"\\n")});
 assert.equal(url,"https://api.ebay.com/commerce/notification/v1/public_key/test-id");
 calls++;
 return Response.json({digest:"SHA256",key:publicKey.export({format:"der",type:"spki"}).toString("base64")});
}
const {GET,POST}=load(path.join(root,"app/api/ebay/notifications/route"));
const endpoint=env.EBAY_NOTIFICATION_ENDPOINT;
const body=JSON.stringify({metadata:{topic:"MARKETPLACE_ACCOUNT_DELETION"},notification:{notificationId:"example",data:{userId:"test"}}});
const signature=crypto.sign("sha256",Buffer.from(body),privateKey).toString("base64");
const header=Buffer.from(JSON.stringify({kid:"test-id",signature})).toString("base64");
const post=(payload,auth)=>POST(new Request(endpoint,{method:"POST",body:payload,headers:{"x-ebay-signature":auth}}));
(async()=>{
 const challenge=new Request(endpoint+"?challenge_code=check%2B12");
 assert.equal(GET(new Request(endpoint)).status,400);
 const expected=crypto.createHash("sha256").update("check+12"+env.EBAY_VERIFICATION_TOKEN+endpoint).digest("hex");
 assert.deepEqual(await GET(challenge).json(),{challengeResponse:expected});
 assert.deepEqual(await GET(new Request(endpoint+"?challenge_code=check+12")).json(),{challengeResponse:expected});
 env.EBAY_VERIFICATION_TOKEN="short";
 assert.equal(GET(challenge).status,503);
 assert.equal((await post(body,"")).status,412);
 assert.equal((await post(body,header)).status,204);
 assert.equal((await post(body,header)).status,204);
 assert.equal((await post(body+" ",header)).status,412);
 assert.equal(calls,1);
 for(const kid of ["compact","escaped"]){
   const auth=Buffer.from(JSON.stringify({kid,signature})).toString("base64");
   assert.equal((await post(body,auth)).status,204);
   assert.equal((await post(body+" ",auth)).status,412);
 }
 console.log("Challenge, signed delivery, duplicate, tamper, cache and missing configuration passed");
})();
