const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("app/admin/idle-session.ts", "utf8");
const js = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
let now = 1000000;
const values = new Map();
const localStorage = { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v) };
const token = "test." + Buffer.from(JSON.stringify({session_id:"test"})).toString("base64url") + ".sig";
function target() {
  const events = new Map();
  return {
    addEventListener: (k,fn) => events.set(k,fn),
    removeEventListener: k => events.delete(k),
    fire: (type,fields={}) => events.get(type)?.({type,isTrusted:true,...fields}),
  };
}
function tab() {
  let timeout, expired = 0;
  const window = Object.assign(target(), {
    setTimeout: (fn,delay) => { timeout = {fn, at:now+delay}; return 1; },
    clearTimeout: () => { timeout = undefined; }
  });
  const document = Object.assign(target(), {visibilityState:"visible"});
  const api = {};
  vm.runInNewContext(js, {window,document,localStorage,atob,Date:{now:()=>now},exports:api});
  return {window,document,api,start:()=>api.watchAdminActivity(token,()=>expired++),
    expired:()=>expired, tick:()=>{if(timeout && timeout.at <= now)timeout.fn();}};
}
const a=tab(), b=tab();
assert.equal(a.api.activeAdminSession(token),false);
a.api.beginAdminSession(token);
a.start();b.start();
now+=299999;
a.tick();assert.equal(a.expired(),0);
a.window.fire("keydown");
now+=1;b.tick();assert.equal(b.expired(),0);
now+=299998;
a.window.fire("focus");a.window.fire("click",{isTrusted:false});
a.tick();assert.equal(a.expired(),0);
now+=1;
a.tick();assert.equal(a.expired(),1);
b.window.fire("pointerdown");assert.equal(b.expired(),1);
const reopened=tab();reopened.start();assert.equal(reopened.expired(),1);
a.api.beginAdminSession(token);
const c=tab();const stop=c.start();
now+=200000;c.window.fire("touchstart");now+=100000;c.tick();assert.equal(c.expired(),0);
stop();now+=199999;c.start();assert.equal(c.expired(),0);
now+=1;c.document.fire("visibilitychange");assert.equal(c.expired(),1);

function jwt(claims) {
  return "hdr." + Buffer.from(JSON.stringify(claims)).toString("base64url") + ".sig";
}
const fat = jwt({ session_id: "sid-0", sub: "sub-0", extra: "++//??==0" });
assert.match(fat.split(".")[1], /[-_]/);
assert.notEqual(fat.split(".")[1].length % 4, 0);
const d = tab();
d.api.beginAdminSession(fat);
assert.equal(d.api.activeAdminSession(fat), true);
const onlySub = jwt({ sub: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" });
d.api.beginAdminSession(onlySub);
assert.equal(d.api.activeAdminSession(onlySub), true);
assert.equal(d.api.idleKey(fat), "bvns-admin-activity:sid-0");
console.log("Passed: five-minute boundary, cross-tab activity, synthetic input, delayed click, reload, touch and wake.");
