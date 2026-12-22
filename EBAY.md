# BVNS eBay setup

This integration uses the eBay US Browse API with delivery to Kenya. Order placement remains manual. The store takes payments through Paystack. Confirm production approval for this exact business model with eBay before enabling live imports.

## Configure and test

1. Create a sandbox keyset at https://developer.ebay.com/my/keys . Put the App ID in EBAY_CLIENT_ID and the Cert ID in EBAY_CLIENT_SECRET. Keep both in server environment settings. Use separate keysets for sandbox and production.
2. Set EBAY_ENVIRONMENT=sandbox and EBAY_STOREFRONT_ENABLED=false. Configure the existing BVNS Supabase and admin sign-in variables. Restart the server or redeploy. Run node scripts/test-ebay.cjs for offline checks.
3. Sign into Admin, open Imports, select eBay US and try a known sandbox item number. Only listings with a fixed USD price, image and shipping cost for Kenya are shown. Sandbox inventories can have no eligible products. Preview results never enter the catalog.
4. Apply database/add-ebay.sql to the existing BVNS Supabase project. New databases can use database/schema.sql instead. The migration expects the original products_source_check constraint and preserves existing rows.
5. After approval, set production credentials and EBAY_ENVIRONMENT=production. Confirm DROPSHIP_USD_TO_KES. The base cost includes the lowest quoted shipping to Kenya. Apply database/pricing.sql after catalog-pagination.sql and configure Pricing & Profit in admin. Duties and taxes are not estimated here.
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

## BVNS operating checklist for eBay sourcing • 22 December 2026

This is an internal review checklist. It does not certify approval or replace the specific agreement issued to BVNS.

### Before publishing an item

1. Identify the source of each photo, specification, review and description. Keep the item ID, original URL, capture time and written licence or supplier authorisation. Record the channels, countries, alteration rights and expiry date covered. A public URL, an API credential and a product purchase do not establish the same rights.
2. Confirm that eBay has approved the exact flow in writing, including BVNS retail pricing, local checkout, manual procurement, shipment to the customer, caching and any use with other suppliers. A Browse API search is not approval for checkout. If permissions are unclear, pause new imports, disable automatic eBay search and hide affected existing items from sale and promotions pending review. Do not erase order evidence required by law.
3. Under the standard API public display rules, visually separate eBay data from other sources, remove data that is no longer public, and keep listing information within six hours of eBay and other eBay content within 24 hours. Verify any stricter contract rules. Check search results, recommendation tiles, product pages, schema, social previews, caches, banners, email campaigns and image matching. Rechecking only at checkout is insufficient. If refresh or removal cannot be assured, withhold the affected data.
4. Use original or independently licensed creative for Facebook, Lyvely, newsletters and promotional cutouts. Verify specific permission before editing or republishing supplier photos, copying descriptions, or deriving visual search data. Keep visible brand marks intact. Never imply eBay endorsement or use seller ratings as BVNS reviews.
5. Check authenticity, product restrictions, safety, Kenya shipping eligibility, exact variant, warranty territory, total landed cost and returns before offering a product. Do not present a supplier comparison price as an established BVNS discount without evidence.

### At purchase and after delivery

- Before launch, confirm the legal trader name, business address, customer contacts, importer responsibilities and any product-specific exceptions with Kenyan counsel. Make material conditions available before acceptance, including any costs that cannot be calculated upfront. Let shoppers decline or correct the order.
- Retain a dated copy of the applicable terms and the accepted price, currency, items, variants, delivery terms, order reference and acceptance time. Deliver a durable written agreement to the buyer within the required period. A payment-provider receipt alone may omit these details. Check that the server enforces acceptance and that the customer receives a copy. These are separate implementation checks.
- Confirm the payment through the provider, check current availability and place the authorised supplier purchase separately. Keep the supplier order ID, tracking and claim deadline linked internally to the BVNS reference. Do not substitute products or increase a paid amount without permission. If fulfilment fails, contact the customer and arrange the appropriate refund.
- Open supplier claims promptly in the purchasing account. Check item eligibility, delivery address, forwarding arrangements and deadlines. Manage the BVNS claim independently. Do not wait for reimbursement from eBay where a customer remedy is due.
- On a rights complaint, record the URL, time and evidence, suspend disputed publication as appropriate, check authorisation and remove unsupported copies across all channels. Contact affected buyers about unsafe or counterfeit goods. Record the decision and allow a response before reinstatement.
- Keep proof of marketing permission for CSV imports. Honour opt-outs across future imports. Verify processor contracts, international transfer grounds, access controls and actual retention jobs. Restrict access to support evidence and redact irrelevant personal details.

### Primary references

- [eBay API licence, especially section 8](https://developer.ebay.com/develop/api-license-agreement)
- [Buy API requirements](https://developer.ebay.com/api-docs/buy/static/buy-requirements.html)
- [eBay images, videos and text](https://www.ebay.com/help/images-text-policy/policies/images-videos-text-policy?id=4240)
- [eBay Money Back Guarantee](https://www.ebay.com/help/policies/ebay-money-back-guarantee-policy/ebay-money-back-guarantee?id=4210)
- [Kenya Consumer Protection Act, especially sections 31–33](https://www.parliament.go.ke/sites/default/files/2017-05/ConsumerProtectionActNo46of2012.pdf)
- [Kenya Data Protection Act, including sections 26, 30, 37 and 48–49](https://www.kentrade.go.ke/site/wp-content/uploads/2022/09/Data-Protection-Act-1.pdf)
