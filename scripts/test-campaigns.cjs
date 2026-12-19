const assert = require("node:assert/strict"),
  fs = require("fs"),
  ts = require("typescript");
const csv = {};
new Function(
  "exports",
  ts.transpileModule(fs.readFileSync("lib/email/campaign-csv.ts", "utf8"), {
    compilerOptions: { module: 1, target: 9 },
  }).outputText,
)(csv);
assert.deepEqual(
  csv.parseAudience(
    '\ufeffName,Email Address\r\n"June, A",A@example.org\r\nJ,a@example.org\nTom,broken\n"Tom\nB",b@example.org',
  ),
  { addresses: ["a@example.org", "b@example.org"], invalid: 1, duplicates: 1 },
);
assert.equal(
  csv.parseAudience("email;name\na@example.org;Test").addresses.length,
  1,
);
assert.throws(() => csv.parseAudience("name\nJoe"));
assert.throws(() => csv.parseAudience('email\n"bad'));
console.log("CSV checks passed");
async function run() {
  const { PGlite } = require(process.argv[2] || "@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(
    "create role service_role;create role anon;create role authenticated;create table public.newsletter_subscribers(email text primary key,created_at timestamptz default now());create table public.products(id bigint primary key,category text,source text,is_active boolean default true,in_stock boolean default true,shop_price int default 100,image_url text default 'https://example.org',created_at timestamptz default now());",
  );
  for (const f of ["hot-deals", "email-campaigns", "email-campaigns"])
    await db.exec(fs.readFileSync("database/" + f + ".sql", "utf8"));
  await db.exec(
    "insert into newsletter_subscribers(email,unsubscribed_at) values ('a@example.org',null),('stop@example.org',now());insert into products(id,category) values(1,'Shoes'),(2,'Phones');",
  );
  const job = "'00000000-0000-4000-a000-000000000001'";
  const count = async (sql) => (await db.query(sql)).rows[0].n;
  const queue = async (id) =>
    count(
      "select campaign_queue(array['a@example.org','stop@example.org','b@example.org']," +
        id +
        ",'Offer',array['Shoes','Phones'],array[1,2]::bigint[],gen_random_uuid()) n",
    );
  assert.equal(await count("select count(*) n from campaign_categories()"), 2);
  assert.equal(await queue("null"), 2);
  assert.equal(await count("select count(*) n from hot_deal_jobs"), 0);
  assert.equal(await queue(job), 2);
  await queue(job);
  assert.equal(await count("select count(*) n from campaign_audience"), 2);
  assert.equal(
    await count(
      "select count(*) n from newsletter_subscribers where campaign_only=false and unsubscribed_at is null",
    ),
    1,
  );
  const batch = "select count(*) n from campaign_batch(" + job + ",null)";
  assert.equal(await count(batch), 2);
  await db.exec(
    "update newsletter_subscribers set unsubscribed_at=now() where email='b@example.org'",
  );
  assert.equal(await count(batch), 1);
  await db.close();
  console.log(
    "Campaign migration, preview, repeat queue, audience isolation and unsubscribe passed",
  );
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
