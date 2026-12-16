const {randomBytes,createHash}=require("node:crypto");
const url=process.env.EBAY_NOTIFICATION_ENDPOINT;
const token=process.env.EBAY_VERIFICATION_TOKEN;
if (!url || !/^https:\/\/[a-z0-9.-]+\/api\/ebay\/notifications$/i.test(url) || !/^[a-zA-Z0-9_-]{32,80}$/.test(token || "")) throw new Error("Check endpoint and token configuration");
const challenge=randomBytes(16).toString("hex");
const expected=createHash("sha256").update(challenge+token+url).digest("hex");
fetch(url+"?challenge_code="+challenge,{redirect:"manual",signal:AbortSignal.timeout(15000)})
.then(async res=>{
  if(res.status!==200) throw new Error("HTTP "+res.status);
  if((await res.json()).challengeResponse!==expected) throw new Error("Unexpected challenge response");
  console.log("Live eBay challenge passed");
}).catch(error=>{console.error("Challenge check failed",error.message);process.exitCode=1});
