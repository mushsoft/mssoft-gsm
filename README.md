# MS Soft GSM

Online shop for phones, spare parts, repair tools and unlock services in Uganda, live at [www.mssoft-gsm.com](https://www.mssoft-gsm.com). It includes customer accounts, a USD wallet, repair guides, testpoint diagrams and an admin panel.

## Stack

- **Next.js 16** (App Router): newer than most published docs, so check `node_modules/next/dist/docs/` before relying on what you remember.
- **Postgres with Prisma 7**: products, orders, wallets, guides, testpoints and rate limits.
- **Supabase**: customer and admin sign-in, plus image and video storage.
- **pawaPay and Flutterwave**: mobile money and card payments. Airtel Money and payment screenshots are confirmed by an admin.
- **Resend** for email, **Sentry** for errors, **Claude** for the admin assistant. All three are optional.
- **Vercel**: hosting.

## Getting started

You need Node.js 22, the version CI uses.

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill it in; the comments explain each setting. Put `DATABASE_URL` and `MIGRATE_DATABASE_URL` in a file named `.env` as well, because the Prisma commands and the seed script only read that one.

3. Start a local database, create the tables and add sample products:
   ```bash
   npx prisma dev --detach
   npx prisma migrate deploy
   npm run db:seed
   ```
   `prisma dev` prints the address to use for both database settings. After a restart, start the same database again with `npx prisma dev start default`.

4. Run the site and open [http://localhost:3000](http://localhost:3000):
   ```bash
   npm run dev
   ```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint |
| `npm run typecheck` | Check types |
| `npm test` | Run the tests (needs the local database) |
| `npm run db:seed` | Add sample products |
| `npm run import:phones` | Import phone specs and images from MobileAPI.dev |

## Tests

`npm test` runs everything. Some tests write to the database in `DATABASE_URL` and then clean up after themselves, so **never run them against the live database**.

Two tests about simultaneous payments need a full Postgres server, because `prisma dev` allows only one connection. They're skipped unless `TEST_DB_CONCURRENT=1` is set. CI runs them.

## CI and deployment

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type check, migrations, tests and a build on every pull request and every push to `main`.

**Every push to `main` goes live.** Vercel runs `vercel-build`, which applies new migrations to the live database and then builds the site. Vercel doesn't wait for CI, so a push that fails CI can still go live. Open a pull request and let CI pass before merging.

Preview deployments run migrations too. Give them their own `MIGRATE_DATABASE_URL` and `DATABASE_URL` in Vercel, or a branch's migrations will be applied to whichever database those settings point to.

To undo a bad release, roll back to the previous deployment in Vercel. This doesn't undo migrations, so keep each migration compatible with the version before it.

## Admin panel

`/admin` manages products, orders, receipts, wallet top-ups, tool orders, repair requests, guides, testpoints, coupons and shop settings.

Admins are Supabase accounts with the role `admin`, which only the service role key can grant. Signing in takes a password and a code from an authenticator app, and lasts 2 hours. `src/proxy.ts` protects the pages, and each `/api/admin` route checks for itself.

To add an admin, set the `email` in `scripts/create-admin-user.mjs`, then run:

```bash
node scripts/create-admin-user.mjs
```

It uses the Supabase project in `.env.local` and prints a one-time link for setting the password. Keep that link private. The authenticator app is set up at the first sign-in.

## Supabase setup

1. From the project's API settings, copy the URL, the `anon` key and the `service_role` key into `.env.local`. The `service_role` key bypasses all access rules, so never expose it to the browser or commit it.
2. In **Storage**, create these buckets and make them **public**:

   | Bucket | Holds |
   | --- | --- |
   | `product-images` | Product photos and site banners |
   | `testpoint-diagrams` | Testpoint diagrams |
   | `repair-guide-media` | Guide thumbnails and videos (limit files to 50 MB) |
   | `repair-request-images` | Photos customers send with repair requests |

   Anyone with a file's link can open it. Wallet payment screenshots are private, so they're kept in the database instead.

If the shop's tables are in a Supabase database, turn on row-level security for every new table in its migration, as `20261231200000_rate_limit` does. Otherwise Supabase's public API may be able to read it.

## Payments

`/api/checkout` creates a `PENDING` order. Prices and stock always come from the database, never from the browser.

| Method | How it's confirmed |
| --- | --- |
| pawaPay | Webhook: `/api/checkout/webhook/pawapay` |
| Flutterwave (mobile money, card) | Webhook: `/api/checkout/webhook` |
| Airtel Money | An admin checks the transaction ID and marks the order paid |
| Wallet top-up by screenshot (MTN, Airtel, Binance) | An admin checks that the money arrived and approves it |

- Webhooks never trust the message they receive. They ask the gateway's own API, and returning from the payment page is not proof of payment.
- Only an explicit failure from the gateway fails an order. If a retry on the same payment page is paid later, the order recovers.
- A payment with the wrong amount or currency changes nothing and sends a Sentry alert.
- Stock goes down when an order is paid. If the last item is sold twice, both orders stand, stock goes negative and the shop gets an email.
- On the live site, gateway test keys are ignored (`src/lib/paymentConfig.ts`).

Wallet top-ups use the same two webhooks. To receive webhooks on your computer, use a tunnel such as `ngrok` and set its address in the gateway's dashboard. For Flutterwave, also set the same secret hash in both places.

## Rate limits

Login, checkout and other sensitive routes use `rateLimit()` from `src/lib/rateLimit.ts`. It counts in Postgres, so all of Vercel's server instances share the same limits. If the database is unavailable, it falls back to counting in memory.

## Importing phone data

`npm run import:phones` imports phone specs and images from [MobileAPI.dev](https://mobileapi.dev), a specs API with a free tier. It reads its settings from `.env`: `DATABASE_URL`, `MOBILEAPI_DEV_KEY` and the Supabase URL and service role key.

Choose what to import with the constants at the top of `prisma/import-phones.ts`, or for one run:

```bash
IMPORT_BRANDS="Samsung" IMPORT_MAX_PER_BRAND=2 npm run import:phones
```

In PowerShell:

```powershell
$env:IMPORT_BRANDS="Samsung"; $env:IMPORT_MAX_PER_BRAND=2; npm run import:phones
```

It's safe to run again. Imported phones have no price or stock, so they can't be bought until you set both in `/admin/products`.

## Sanity Studio

`/studio` still opens the Sanity editor defined in `sanity.config.ts`, but the shop no longer reads from it. Manage products, testpoints and guides in `/admin`.

## Project structure

- `src/app/`: pages and API routes
- `src/components/`: UI components
- `src/lib/`: payments, wallet, sign-in, email and other shared code, with tests alongside
- `src/proxy.ts`: runs before each page, and protects `/admin` and `/account`
- `prisma/`: database schema, migrations, seed and phone import
- `scripts/`: one-off admin scripts
