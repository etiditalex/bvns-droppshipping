# BVNS eBay setup

This integration uses the eBay US Browse API with delivery to Kenya. Order placement remains manual. The store takes payments through Paystack. Confirm production approval for this exact business model with eBay before enabling live imports.

## Configure and test

1. Create a sandbox keyset at https://developer.ebay.com/my/keys . Put the App ID in EBAY_CLIENT_ID and the Cert ID in EBAY_CLIENT_SECRET. Keep both in server environment settings. Use separate keysets for sandbox and production.
2. Set EBAY_ENVIRONMENT=sandbox and EBAY_STOREFRONT_ENABLED=false. Configure the existing BVNS Supabase and admin sign-in variables. Restart the server or redeploy. Run node scripts/test-ebay.cjs for offline checks.
3. Sign into Admin, open Imports, select eBay US and try a known sandbox item number. Only listings with a fixed USD price, image and shipping cost for Kenya are shown. Sandbox inventories can have no eligible products. Preview results never enter the catalog.
4. Apply database/add-ebay.sql to the existing BVNS Supabase project. New databases can use database/schema.sql instead. The migration expects the original products_source_check constraint and preserves existing rows.
5. After approval, set production credentials and EBAY_ENVIRONMENT=production. Confirm DROPSHIP_USD_TO_KES and DROPSHIP_MARKUP_PERCENT. The base price is the USD price plus the lowest quoted supplier shipping charge, converted to KSh and marked up, rounded up to a shilling. Department markup and BVNS checkout delivery fees still apply. Duties and taxes are not estimated here.
6. Redeploy and import one eligible listing. Production imports are live immediately. Check catalog price, department, product page and order details before enabling wider search. Repeat searches preserve saved prices and visibility. If a cost increases, update the admin base price after reviewing the supplier listing. Checkout blocks unavailable or unconfirmed items.
7. Set EBAY_STOREFRONT_ENABLED=true and redeploy only if storefront searches and department fills should automatically import listings. A keyword can query both providers. Use an ebay.com/itm link to target eBay specifically. Admin imports work independently of the public search switch.

## Pause or roll back

Disable EBAY_STOREFRONT_ENABLED and redeploy to stop automated pulls. Hide published eBay listings in the catalog before revoking credentials. Keep the schema and supplier IDs for order history. Sandbox mode cannot validate production carts.

Documentation: https://developer.ebay.com/api-docs/buy/buy-requirements.html

## Marketplace account deletion endpoint

Use the production App ID and Cert ID for EBAY_CLIENT_ID and EBAY_CLIENT_SECRET. The deletion notice is signed by eBay production, so the signing-key lookup always calls api.ebay.com. Leave EBAY_ENVIRONMENT=sandbox if admin imports should stay previews, and keep EBAY_STOREFRONT_ENABLED=false until approved for live searches.

- EBAY_NOTIFICATION_ENDPOINT=https://bvns.co.ke/api/ebay/notifications
- EBAY_VERIFICATION_TOKEN is the private 64-character value in the local .env.local file. Use this same value on eBay. Never commit it or put it in a NEXT_PUBLIC variable.

After deployment run node --env-file=.env.local scripts/check-ebay-endpoint.cjs from the project root. If it passes, save the exact URL and verification token under Marketplace Account Deletion, then send a test notification. The GET check verifies the challenge only. The signed POST also needs the matching eBay application credentials for public key retrieval.

The current integration stores item IDs and listing data only. It has no eBay user accounts to remove. If eBay user IDs, usernames or account tokens are persisted in future, add the corresponding data deletion handler before turning on that feature.
