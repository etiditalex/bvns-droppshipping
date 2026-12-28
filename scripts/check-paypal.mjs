import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
const read = key => process.env[key]?.trim();
const issues = [];
for (const key of ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID",
  "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]) {
  if (!read(key)) issues.push(key);
}
if (!["sandbox", "live"].includes(read("PAYPAL_ENV"))) issues.push("PAYPAL_ENV");
const rate = read("PAYPAL_USD_TO_KES") || "";
if (!/^\d{1,6}(\.\d{1,4})?$/.test(rate) || Number(rate) <= 0) issues.push("PAYPAL_USD_TO_KES");
if (issues.length) {
  console.error("Missing or invalid settings:", issues.join(", "));
  process.exitCode = 1;
} else {
  console.log("Settings present for", read("PAYPAL_ENV"), "- credentials have not been authenticated.");
}
console.log("Confirm database/paypal.sql has run and the matching PayPal webhook points to /api/paypal/webhook.");

