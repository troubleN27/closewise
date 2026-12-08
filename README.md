<p align="center"><a href="README.ru.md">Русский</a> · <b>English</b></p>

# Closewise

![Closewise — deals board](docs/screenshots/en-deals.png)

Closewise is a simple CRM for small teams (2–10 people): contacts and companies, deals in a sales pipeline, tasks and reports in one workspace. A free Free plan and a paid Pro subscription.

The product is available in Russian and English. Live version: https://closewise-beta.vercel.app

## Screenshots

<p>
  <img src="docs/screenshots/en-dashboard.png" alt="Dashboard on desktop" width="49%">
  <img src="docs/screenshots/en-mobile.png" alt="Closewise on a phone" width="49%">
</p>

## Features

- **Contacts and companies** — records with tabs, filters, tags, bulk actions, duplicate checks, CSV export, CSV import (Pro).
- **Pipelines and deals** — kanban with drag and drop (mouse, touch, keyboard), a filterable list, won and lost with a reason.
- **Tasks** — "My tasks" grouped by due date in the user's time zone, tasks on records.
- **Notes, activity feed, global search** (Ctrl/⌘+K).
- **Team** — workspaces, roles (owner, admin, member), invitations by email and link.
- **Dashboard** — key metrics on Free; revenue, conversion, loss reasons, forecast and team results on Pro.
- **Plans** — Free and Pro (Stripe Checkout, Stripe customer portal, webhooks, 14-day trial).
- **Onboarding** — a workspace with sample data (companies, contacts, deals, tasks, notes) or an empty one; sample data is removed with one button in settings.
- **Guest access** — "Try without signing up": a separate pre-filled workspace for 24 hours, no registration (see "Guest access").
- **Public website** — home, pricing, terms of use and privacy policy; sitemap, robots, Open Graph.

## Stack

- **Next.js 16** (App Router, TypeScript) — website, app and API
- **Tailwind CSS 4 + shadcn/ui**, lucide-react icons, Sonner toasts; a single dark theme, Onest font
- **GSAP** (`gsap`, `@gsap/react`) — UI and website animations (respecting `prefers-reduced-motion`)
- **next-intl** — RU/EN
- **Neon (PostgreSQL)** + **Drizzle ORM** / drizzle-kit
- **Better Auth** — email and password, email verification, password reset, workspaces and roles (`organization` plugin)
- **Stripe** — Pro subscription: Checkout, Customer Portal, webhooks; test mode
- **nodemailer** (SMTP) + **React Email** — emails
- **Vitest** — unit and integration tests, **Playwright** — e2e tests and website screenshots

## Quick start

Requirements: Node.js 22+ (24 recommended), npm.

```powershell
npm install
Copy-Item .env.example .env.local   # fill in the values
npm run db:migrate
npm run dev
```

The app opens at http://localhost:3000 (the root redirects to `/ru` or `/en` based on the browser language).

## Environment variables

The full list is in [.env.example](.env.example). `.env.local` is not committed.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon pooled connection string (`dev` branch) |
| `TEST_DATABASE_URL` | `test` branch for integration tests |
| `BETTER_AUTH_SECRET` | Session secret; generate one: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | App URL |
| `STRIPE_SECRET_KEY` | Stripe test-mode secret key (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret (`whsec_…`) |
| `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY` | Pro price IDs — written by `npm run stripe:setup -- --write` |
| `SMTP_*`, `MAIL_FROM` | Sending email |
| `CRON_SECRET` | Secret for `/api/cron/guest-cleanup` (Vercel Cron sends it as `Authorization: Bearer …`); any long random string |
| `GUEST_DAILY_LIMIT` | How many guest sign-ins per day are allowed site-wide (default 200) |

### Email (Gmail)

Emails are sent via Gmail SMTP with a Google app password.

1. Turn on 2-Step Verification in your Google account: https://myaccount.google.com/signinoptions/twosv
2. Create an app password: https://myaccount.google.com/apppasswords — enter a name (for example, `Closewise`) and copy the 16-character password (spaces are optional).
3. Fill in `.env.local`:
   - `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`
   - `SMTP_USER` — the full Gmail address;
   - `SMTP_PASSWORD` — the app password (not your account password);
   - `MAIL_FROM` — `"Closewise <you@gmail.com>"`, with the same address as `SMTP_USER` (otherwise Gmail substitutes the mailbox address).
4. Restart `npm run dev`.

Gmail's limit is about 500 emails per day per account.

In development without SMTP configured, emails are not sent and the link from the email is printed to the server console. In production, missing SMTP is an error.

### Stripe (test mode)

Payments run in Stripe test mode (sandbox) — no account activation needed.

1. Sign up at https://dashboard.stripe.com and switch to test mode (sandbox). In **Developers → API keys**, copy the **Secret key** (`sk_test_…`) into `STRIPE_SECRET_KEY` in `.env.local`.
2. Create the Pro product and prices ($29 per month, $290 per year) and configure the customer portal:
   ```powershell
   npm run stripe:setup -- --write
   ```
   The script is safe to re-run — it finds the existing product and prices. With `--write` the price IDs are written to `.env.local`; without it they are printed. It also configures the Customer Portal: switching the billing period, canceling at period end, updating the card, invoices (editable in **Settings → Billing → Customer portal**).
3. Webhooks locally — via the Stripe CLI (`winget install Stripe.StripeCli`). In a second terminal next to `npm run dev`:
   ```powershell
   npm run stripe:listen
   ```
   The command takes the test key from `.env.local` (no `stripe login` needed) and forwards the required events to `localhost:3000/api/stripe/webhook` (another port: `npm run stripe:listen -- --port 3100`). It prints a `whsec_…` — that is `STRIPE_WEBHOOK_SECRET` for local development; if `.env.local` has a different one, the command warns you — replace the value and restart `npm run dev`. **Without this command running, the Stripe payment succeeds but Pro is not enabled in the app** — nobody receives the webhook.
4. Check: **Settings → Plan & billing → Upgrade to Pro**, card `4242 4242 4242 4242`, any future date and any CVC. After payment the page shows "Activating your subscription…" until the webhook arrives.

The trial (14 days) is granted to a workspace once. The subscription status changes only via Stripe webhooks; redelivering an event changes nothing (the `stripe_events` table).

### Neon

1. Create a Neon project with `dev` and `test` branches (0.25 CU compute is enough).
2. Copy the pooled connection strings into `DATABASE_URL` and `TEST_DATABASE_URL`.
3. Apply migrations: `npm run db:migrate` (dev) and `npm run db:migrate:test` (test).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and start |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript type check |
| `npm test` | Unit and integration tests (Vitest; integration tests need `TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright e2e tests (see "Tests") |
| `npm run screenshots` | Take app screenshots (3x) for the website into `public/screenshots/` |
| `npm run db:generate` | Create a migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:migrate:test` | Apply migrations to `TEST_DATABASE_URL` |
| `npm run db:studio` | Drizzle Studio |
| `npm run stripe:setup` | Pro product and prices in Stripe, Customer Portal settings (`-- --write` — write price IDs to `.env.local`) |
| `npm run stripe:listen` | Forward Stripe webhooks to the local server — required for a test payment to enable Pro (`-- --port 3100` — another port) |
| `npm run auth:generate` | Regenerate Better Auth tables in `src/db/auth-schema.ts` |
| `npm run guest:cleanup` | Delete expired guest workspaces and guests from the `DATABASE_URL` database (`-- --all` — all guest workspaces) |

## Tests

- **Unit tests** (`tests/unit`) — permissions, limits, dashboard calculations, CSV, sample data, translations (RU and EN keys match).
- **Integration tests** (`tests/integration`) — workspace isolation, roles, limits, Stripe webhooks, import, sample data, guest access (restrictions, guest isolation, sign-in limits, cleanup). They use the Neon `test` branch (`TEST_DATABASE_URL`) and delete the records they create.
- **E2E** (`tests/e2e`) — sign-up with email verification → onboarding with sample data → creating a deal and moving it to another stage → inviting a member → Free limit → upgrading to Pro with a test card in Stripe Checkout → limit lifted; guest sign-in → moving a deal → restricted actions unavailable; website pages in RU and EN.

Tests run in the installed Google Chrome (`channel: "chrome"`). Before the first e2e run, log in to the Stripe CLI:

```powershell
stripe login
```

`npm run test:e2e` starts on its own:

- a separate development server on port 3100 (build folder `.next-e2e`, database — the `test` branch); emails are not sent but saved to `.e2e/mail` — the test takes links from them;
- `stripe listen` forwarding webhooks to port 3100 (requires the Stripe CLI after `stripe login` and Stripe test keys in `.env.local`).

You don't need to stop `npm run dev` on port 3000. The user, workspace and Stripe subscription created by the test are deleted after the run. Report of a failed run: `npx playwright show-report`.

`npm run screenshots` starts the same server, creates workspaces with sample data in RU and EN and captures the app at 3x into `public/screenshots/`: the full board (`{locale}-deals.png`) and pages without the sidebar (`{locale}-{name}-content.png`). The website imports the images statically (`src/lib/screenshot-images.ts`): sizes come from the files, and the content hash in the URL ensures that after a re-shoot the new version is served, not a cached old one.

## Guest access

The **"Try without signing up"** button (home, pricing, sign-in page) opens a visitor's own "Brightline Studio" workspace with data in a couple of seconds: 25 contacts, 8 companies, 18 deals, tasks and notes (via the existing sample data), USD currency.

- **How it works.** The guest user is created by the Better Auth `anonymous` plugin (no email or password; internal address `guest-…@guest.closewise.invalid`). Sign-in is only possible via the `startGuestSession` Server Action: the public `/api/auth/sign-in/anonymous` endpoint is closed. The workspace is marked with `organization.is_guest`, its lifetime is `guest_expires_at` (24 hours).
- **Allowed:** the whole CRM, kanban, tasks, Pro reports, CSV export, changing the language, upgrading to Pro in Stripe Checkout with the test card `4242 4242 4242 4242` (a hint is shown on the "Plan & billing" page).
- **Not allowed:** CSV import, invitations and role changes, creating and deleting workspaces, deleting the account, changing email and password. Restrictions are enforced on the server (Server Actions and Better Auth endpoints); in the UI these controls are disabled with the hint "Not available in guest access".
- **Emails** are not sent to guest users (including trial and payment emails).
- **Limits:** 10 guest sign-ins per day per IP (the IP is stored only as a hash) and `GUEST_DAILY_LIMIT` (200) site-wide. When exceeded, the visitor is offered to sign up.
- **Create account** in the banner at the top of the app ends the guest session and opens sign-up; the guest workspace is not carried over.
- **Deletion.** Once a day Vercel Cron (`0 22 * * *` UTC, `vercel.json`) calls `GET /api/cron/guest-cleanup` with `Authorization: Bearer ${CRON_SECRET}`. Expired guest workspaces are deleted with all their data, their Stripe subscriptions are canceled (Stripe errors are logged and don't stop the cleanup), then guest users without workspaces and their sessions are deleted. Since the cron runs once a day, actual deletion happens after 24–48 hours; after expiry the banner shows "will be deleted soon". Stripe webhooks for already deleted workspaces are accepted without errors.
- **Manually:** `npm run guest:cleanup` (expired) or `npm run guest:cleanup -- --all` (all guest workspaces) — for the `DATABASE_URL` database.

## Structure

```
docs/               PRD, technical specification and README screenshots
messages/           RU/EN translations (website, app, emails)
db/migrations/      drizzle-kit SQL migrations
public/screenshots/ App screenshots for the website (npm run screenshots)
scripts/            Utility scripts (Stripe, Better Auth schema, test DB migrations)
src/app/[locale]/   Website, sign-in and sign-up, onboarding, the app /app/{workspace}
src/app/api/auth/   Better Auth handler
src/app/api/stripe/ Stripe webhook
src/app/api/cron/   Daily guest data cleanup (Vercel Cron)
src/components/     UI components (ui — shadcn/ui, marketing — website)
src/db/             Drizzle schema and connection
src/emails/         Email templates
src/i18n/           next-intl configuration
src/lib/            Auth, permissions, plans, email, validation, sample data
src/server/         Server queries and Server Actions
src/proxy.ts        Locales and /app protection
tests/              Unit, integration and e2e tests
```

## Deployment

Deploy to Vercel, database on Neon. Before deploying, make sure the project builds: `npm run build`.

### 1. Neon

1. A Neon project (region close to your users), 0.25 CU compute.
2. Save the pooled connection string of the main branch — this is `DATABASE_URL` for production.
3. Apply migrations to the production database: temporarily put this string into `DATABASE_URL` in `.env.local`, run `npm run db:migrate` and put the `dev` branch string back.

### 2. Stripe (test mode)

1. In the Stripe sandbox: a `sk_test_…` key and `npm run stripe:setup` (see "Stripe (test mode)" above) — product, prices $29 per month and $290 per year, Customer Portal settings (period switch, cancel at period end, card update, invoices).
2. **Developers → Webhooks → Add endpoint**: URL `https://{your-domain}/api/stripe/webhook`, events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.trial_will_end`.
3. This webhook's signing secret (`whsec_…`) is `STRIPE_WEBHOOK_SECRET` on the hosting; it differs from the `stripe listen` secret.

### 3. Email (Gmail)

A Gmail account with 2-Step Verification and an app password — see "Email (Gmail)" above. Variables `SMTP_*` and `MAIL_FROM`. In production without SMTP no emails are sent, and users can't verify their email.

### 4. Vercel

1. **Add New → Project**, import the repository (Framework Preset — Next.js, default build settings).
2. **Settings → Environment Variables** — all variables from `.env.example` except `TEST_DATABASE_URL`:
   - `DATABASE_URL` — the Neon production string;
   - `BETTER_AUTH_SECRET` — a new random secret (not the local one);
   - `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` — `https://{your-domain}` without a trailing `/`;
   - `STRIPE_*`, `SMTP_*`, `MAIL_FROM`;
   - `CRON_SECRET` — a long random string (Vercel Cron sends it in the `Authorization` header), `GUEST_DAILY_LIMIT` — optional.
3. The guest data cleanup cron job is picked up from `vercel.json` automatically on deploy (**Settings → Cron Jobs**).
4. **Deploy**. After changing `NEXT_PUBLIC_APP_URL`, redeploy — the variable is inlined at build time.
5. If you add your own domain (**Settings → Domains**), update `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` and the Stripe webhook URL.

### 5. Post-deploy checks

1. Sign up → the verification email arrives → onboarding "with sample data".
2. **Settings → Plan & billing → Upgrade to Pro**: test card `4242 4242 4242 4242`, any future date, any CVC → status "Trial".
3. In the Stripe Dashboard, all webhook events are delivered with a 200 response.
4. In an incognito window, "Try without signing up" → a pre-filled guest workspace opens.
5. **Settings → Cron Jobs → Run** for `/api/cron/guest-cleanup` → 200 response.
