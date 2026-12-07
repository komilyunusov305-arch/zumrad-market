# Zumrad Market

Zumrad Market is a mobile-first grocery catalogue with a public product listing, a protected store editor, an administrator-only Telegram bot, and a Supabase-backed digital loyalty card. Website and loyalty features use only the Supabase anon/publishable key; the service-role key remains private to trusted server-side tooling.

## Project layout

- `website/` — public catalogue, customer authentication, loyalty dashboard, store editor, and loyalty admin interface.
- `website/auth.mjs` — Supabase Auth email/password and phone OTP session handling.
- `website/loyalty.mjs` — customer-facing loyalty labels and progress presentation.
- `scripts/write-config.js` — generates browser-public Supabase settings for Netlify.
- `supabase/schema.sql` — base schema for a new Supabase project.
- `supabase/migrations/2026120701_store_admins_and_categories.sql` — existing-store admin and category migration.
- `supabase/migrations/2026120702_loyalty_system.sql` — profiles, loyalty ledger, request workflow, RLS, roles, and atomic RPCs.
- `bot/` — existing aiogram administrator bot and product/category management.
- `tests/` — catalogue and loyalty UI tests, plus a SQL check of the server-side purchase threshold.

## Database setup

Use the same Supabase project as the catalogue and bot.

### New Supabase project

1. Run `supabase/schema.sql` in the Supabase SQL Editor.
2. Run `supabase/migrations/2026120702_loyalty_system.sql`.
3. Keep the pilot store unpublished until its owner approves the public information.

### Existing project

1. If not already applied, run `supabase/migrations/2026120701_store_admins_and_categories.sql`.
2. Run `supabase/migrations/2026120702_loyalty_system.sql`.
3. Both migrations preserve existing catalogue data. The loyalty migration adds tables/functions and backfills verified contact details for existing Auth users; it does not create loyalty cards or award stamps retroactively.

The loyalty migration creates:

- `profiles`, with verified email/phone synchronized from Supabase Auth.
- `loyalty_admin_users`, with `cashier`, `admin`, and `owner` roles.
- `loyalty_cards`, `purchase_requests`, `stamp_transactions`, `reward_requests`, and `loyalty_audit_logs`.
- RLS policies and security-definer database functions. Browser users cannot write card balances, stamp transactions, approval fields, admin assignments, or audit rows directly.

### Configure Supabase Auth

Email and phone sign-in are provided by Supabase Auth. Do not enter credentials in website source files.

1. In Supabase Dashboard → Authentication → Providers, enable Email and require email confirmation.
2. Set the project Site URL and allowed redirect URLs for local development and the production domain. Use HTTPS for the published site.
3. Configure a production SMTP provider for reliable confirmation email delivery. Supabase’s default email service is intended for development/testing and may be rate limited.
4. For phone sign-up/login, enable the Phone provider and configure a real SMS provider in Supabase Auth (for example Twilio credentials and messaging service). Configure the provider’s approved sender/template and appropriate rate limits.
5. Test delivery and verification using actual provider credentials before launch. The website sends real Supabase OTP requests; it never fabricates a successful SMS or email verification. If the SMS provider is missing/misconfigured, Supabase’s error is shown to the user.

SMS delivery and production SMTP may incur provider charges. This project does not create provider accounts, add credentials, or deploy anything.

### Assign store and loyalty administrators

Create/invite each staff account in Supabase Dashboard → Authentication → Users and copy its Auth UUID. Then assign the required loyalty role using the SQL Editor. Replace the UUID with the real staff user UUID:

```sql
insert into public.loyalty_admin_users (store_id, user_id, role)
select id, '00000000-0000-0000-0000-000000000000'::uuid, 'owner'
from public.stores
where slug = 'pilot-store'
on conflict (store_id, user_id)
do update set role = excluded.role;
```

Use `cashier` for staff who may look up customers and submit pending purchases. Use `admin` or `owner` for staff who may approve/reject purchases, approve/reject rewards, mark rewards as delivered, and view the audit log. Admin assignments are database-managed and cannot be changed from the public website.

To let the same user edit store description/address/phone, also assign that Auth UUID to `public.store_admins` as described in the existing store-admin setup. Loyalty roles do not grant store-information editing.

## Loyalty rules and workflow

- Every approved purchase of at least **200,000 UZS** awards exactly one stamp. Below that threshold awards zero; a larger purchase still awards only one.
- A cashier/admin/owner submits a pending purchase using the customer’s verified phone number or loyalty QR code, actual amount, and receipt/reference.
- A pending request awards no stamp. Only an `admin` or `owner` can approve/reject it. The database prevents self-approval, rejects duplicate receipt references per store, and records the reviewer/time.
- Approval, balance update, stamp ledger insertion, and audit record happen in one database transaction. A unique ledger constraint prevents duplicate awards if a request is retried.
- Ten stamps unlock one Pepsi 1.5L or Fanta 1.5L reward. Customers may have one open reward request at a time.
- Requesting or approving a reward does not deduct stamps. Ten stamps are deducted only by the atomic delivery function after an authorized admin marks it as actually handed over. A 12-stamp balance therefore becomes 2 after one delivered reward.
- Stamps do not expire. Customers can view purchase statuses, stamp transactions, reward requests, delivery history, and their customer QR code in the loyalty section.

## Run locally

Requirements: Python 3.10+ for a static server; Node.js 18+ to run the included JavaScript tests and Netlify configuration generator.

1. From the project root, confirm `website\config.json` uses the correct store slug (`pilot-store` by default), or generate it from environment variables. It may contain only the Supabase URL, public anon/publishable key, and store slug. Never put a service-role key in the website.
2. Run:

   ```powershell
   cd website
   py -m http.server 8000
   ```

3. Visit `http://localhost:8000`.

The loyalty area is unavailable until Supabase is configured and the store is published. With an empty configuration, the catalogue remains clearly labelled demo data and sign-up is not simulated.

### Customer account

- Email: customer enters a name, email, and password. Supabase sends the confirmation link; after confirming, the customer signs in with the verified email and password.
- Phone: customer chooses registration or sign-in, enters an E.164 phone number (such as `+998...`), requests an SMS, then enters the received OTP.
- The site keeps the short-lived Auth session in `sessionStorage` for the current browser tab. Supabase refresh tokens are used to refresh the session; closing the tab ends the local session.
- Only a verified email or verified phone can create a loyalty card. Email and phone profile fields are read-only in the public app; customers may update only their display name.

The customer QR code is generated in the browser with the pinned `qrcode-generator` script from jsDelivr. The code identifies a card; it is not an authentication credential. Cashiers may scan it with a keyboard-style QR scanner into the customer identifier field, or enter the customer’s verified phone number.

### Store editor and loyalty admin

The footer’s **Admin kirish** opens the protected admin area. Staff sign in with their provisioned Supabase Auth account. The store editor appears only for assigned `store_admins`; loyalty tools/actions are checked independently against `loyalty_admin_users` by database functions and RLS.

- Cashier: submit a pending purchase, search customers, and view customer loyalty history.
- Admin/owner: all cashier actions plus purchase approval/rejection, reward approval/rejection/delivery, and audit-log access.
- Customers cannot submit or approve purchase requests, change balances, alter ledger rows, or invoke administrative actions.

All amounts, decisions, and stamp changes are revalidated server-side. Do not treat client-side visibility or disabled buttons as authorization.

## Telegram administrator bot

From the project root copy `.env.example` to `.env`. Set `TELEGRAM_BOT_TOKEN`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORE_ID`, and comma-separated `ADMIN_TELEGRAM_IDS`. The service-role key is for the private bot only.

```powershell
cd bot
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

Existing product commands are preserved:

- `/add` — add a product.
- `/products` — list active products.
- `/price PRODUCT_ID PRICE` — change a price.
- `/stock PRODUCT_ID in_stock|out_of_stock|unknown` — set availability.
- `/cancel` — cancel an active add flow.

Category commands are also preserved:

- `/categories` — list categories with IDs.
- `/category_add NAME` — create a category.
- `/category_rename CATEGORY_ID NEW_NAME` — rename while preserving linked products.
- `/category_delete CATEGORY_ID` — review deletion effect.
- `/category_delete CATEGORY_ID tasdiqlayman` — confirm; products remain and become uncategorized.

All bot commands remain restricted to `ADMIN_TELEGRAM_IDS` and scoped to `STORE_ID`.

## Tests and verification

Run the dependency-free JavaScript tests from the project root:

```powershell
node --test tests\catalogue.test.mjs tests\loyalty.test.mjs
```

After applying the loyalty migration, run `tests\loyalty-rules.sql` in the Supabase SQL Editor. It checks the database purchase threshold for 199,999, 200,000, 450,000, and 1,000,000 UZS.

For full acceptance testing, use a separate test store and verified test accounts:

1. Submit 199,999, 200,000, 450,000, and 1,000,000 UZS purchases. Confirm each remains pending with no balance change.
2. Approve each: the below-threshold purchase adds zero; each of the other three adds exactly one.
3. Submit the same receipt/reference twice and confirm the second submission is rejected.
4. Verify an ordinary customer cannot submit/approve purchases, change their balance, insert ledger rows, or access admin RPCs. Verify an assigned cashier can submit but cannot approve. Verify an admin/owner can approve, and cannot approve their own purchase.
5. With 10 stamps, request Pepsi and then Fanta while the request is open; the duplicate active reward request must fail. Approve the first reward and confirm balance remains 10 until it is marked delivered.
6. Deliver the reward and verify exactly 10 stamps are deducted. Start with 12 stamps in a separate test case and confirm one delivery leaves 2. Verify repeat delivery fails.
7. Test email confirmation and SMS OTP through configured providers; test the dashboard, QR, and admin actions on mobile and desktop.

No Supabase project credentials or configured email/SMS providers are included in this repository. Therefore the database integration/authorization checks and real message delivery must be run against your configured Supabase test project before launch.

## Netlify

1. Import the project with its root as the base directory.
2. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`), and `SUPABASE_STORE_SLUG` as Netlify environment variables.
3. `netlify.toml` runs `node scripts/write-config.js` and publishes `website/`. The script rejects service-role/secret keys.
4. Add the production site URL to Supabase Auth’s allowed redirect URLs and configure email/SMS providers before enabling customer registration.
5. Confirm the store owner has approved the public store information before publishing.
