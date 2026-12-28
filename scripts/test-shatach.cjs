const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { test } = require("node:test");

function fixture(pages, key = "", signedIn = true) {
  const calls = [], writes = [];
  const storage = {
    getBucket: async () => ({ data: { public: false } }),
    from: () => ({
      upload: async (_, bytes) => { writes.push(JSON.parse(bytes)); return {}; },
      download: async () => ({ data: new Blob([JSON.stringify(writes.at(-1))]) }),
    }),
  };
  const deps = {
    "next/server": { NextResponse: Response },
    "@/lib/admin-auth": { requireAdmin: async () => signedIn
      ? { admin: { storage }, userId: "admin" } : { error: new Response(null, {status:401}) } },
    "@/lib/rate-limit": { checkDropshipImportRateLimit: () => ({ allowed:true }) },
  };
  const mod = {};
  const helper = {};
  const compile = file => ts.transpile(fs.readFileSync(file,"utf8"), { module: ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 });
  const src = fs.readFileSync("app/api/admin/import/route.ts", "utf8");
  const js = ts.transpile(src, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  const fetch = async (url, opts) => {
    calls.push({url, opts});
    const page = pages.shift();
    return page instanceof Response ? page : Response.json(page);
  };
  deps["./shatach"] = helper;
  new Function("exports", "require", "fetch", "process", compile("app/api/admin/import/shatach.ts"))(helper, name=>deps[name], fetch, {env:{SHATACH_API_KEY:key}});
  new Function("exports", "require", "fetch", "process", js)(mod, name => deps[name], fetch,
    { env: { SHATACH_API_KEY:key } });
  return { calls, writes, run: (action="pull") => mod.POST({ json:async () => ({supplier:"shatach", action}) }) };
}

const item = {id:2, name:"Laptop", price:89990, currency:"KES", availability:"in_stock", inStock:true};
const page = {page:1,total:1,products:[item]};
test("admin access required before fetch", async () => {
  const f=fixture([], "", false);
  assert.equal((await f.run()).status,401);
  assert.equal(f.calls.length,0);
});
test("demo never saves and the server key stays private", async () => {
  for(const key of ["","shk_test_example","live-fixture"]) {
    const f=fixture([{...page,test:true}],key);
    const result=await (await f.run()).json();
    assert.equal(result.products[0].price,89990);
    assert.equal(result.saved,false);
    assert.equal(f.writes.length,0);
    assert.equal(f.calls[0].opts.headers.Authorization,"Bearer "+(key||"shk_test_shatach_developers"));
    assert(!JSON.stringify(result).includes(key||"shk_test"));
  }
});
test("complete multi-page live pull with restricted stock, saved read and delisting", async () => {
  const f=fixture([{...page,total:2},{page:2,total:2,products:[{...item,id:3,availability:"to_order"}]},page],"live-fixture");
  assert.equal((await f.run()).status,200);
  assert.match(f.calls[1].url,/pageSize=200&page=2/);
  assert.equal(f.writes.length,1);
  const saved=await (await f.run("saved")).json();
  assert.deepEqual(saved.products.map(p=>p.inStock),[true,false]);
  await f.run();
  assert.deepEqual(f.writes.at(-1).products.map(p=>p.id),[2]);
});
test("inconsistent data and supplier errors preserve the last good snapshot",async()=>{
  for(const second of [new Response(null,{status:429}),new Response(null,{status:401}),
    {...page,page:2,total:2}, {...page,page:2,total:2,products:[]},
    {...page,page:2,total:2,products:[{...item,id:5,currency:"USD"}]}]){
    const f=fixture([page,{...page,total:2},second],"live-fixture");
    await f.run();
    assert.equal((await f.run()).status,502);
    assert.equal(f.writes.length,1);
  }
});
