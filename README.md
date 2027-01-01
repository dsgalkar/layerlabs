# LayerLabs

E-commerce storefront and on-demand custom 3D printing studio for **LayerLabs** (*Design • Print • Innovate*), manufactured by **MRS Solutions** (*Innovate • Build • Grow*).

## Features

- **Ready-to-Print Storefront** — Filterable catalog (Lighting, Planters, Desk & Tech, Home Decor, Custom Gifts) with interactive color finish swatches, search, quick-view modal, INR pricing, and persistent cart drawer.
- **Custom 3D Print Studio** — Drag-and-drop binary/ASCII `.STL` parser (plus `.OBJ`, `.3MF`, `.STEP` attachment support) with live interactive Three.js build-plate preview, FDM layer-line & mesh toggles, dimension sliders, material selector, infill %, automatic bulk discount tiers (`5+`, `20+`, `50+`), instant INR quoting, and inline CAD quote request form.
- **Material Comparison Matrix** — Interactive comparison across PLA+, Silk PLA, PETG, TPU, and Tough SLA Resin.
- **About Us & MSME Udyam Section** — Showcases both **LayerLabs** and **MRS Solutions** logos alongside a dedicated copyable MSME Udyam registration space (`UDYAM-XX-00-0000000` placeholder).
- **Checkout & Promo Flow** — Promo code support (`LAYER10` / `MRS10`), free pan-India shipping progress (`₹1,999`), GSTIN validation, UPI/Card/COD options, and order confirmation ID.

## Development

```bash
npm install
npm run dev
```

## Verification & Build

```bash
node --test tests/logic.test.mjs
npm run typecheck
npm run build
```

## AWS Amplify Gen 3 + Free Outsourced Stack (1,000 Users/Day)

See **[docs/AMPLIFY_GEN3_FREE_GUIDE.md](docs/AMPLIFY_GEN3_FREE_GUIDE.md)** for the complete step-by-step free deployment guide using:
- **AWS Amplify Gen 3** (`amplify.jsonc`, `migrations/20270101091000_init_layerlabs.sql`, `migrations/20270101091001_seed_catalog.sql`, `src/utils/amplifyBackend.ts`) for Hosting, WAF, managed PostgreSQL with RLS, and Auth.
- **Cloudflare R2 + Pages Functions** (`functions/api/*` with `ALLOWED_ORIGINS` CORS middleware) for uploads, payments (dummy/trial Razorpay API ready), webhooks, Upstash Redis rate limiting, and Resend emails.
- **GitHub Actions** for CI and scheduled jobs.

## \$0/Month Production Stack (Cloudflare Pages + Supabase + R2 + Trial Pay)

This repo is now wired for the free commercial-compliant stack alongside the existing Vercel setup:

- **Hosting & Edge API:** Cloudflare Pages + Pages Functions (`functions/api/*`, Web Crypto `crypto.subtle`, `public/_routes.json`, `public/_headers`, `public/_redirects`).
- **Database & Auth:** Supabase Free (`supabase/schema.sql` with RLS + `supabase/seed.sql` + `src/utils/supabase.ts` + auto-hydrating `StoreContext.tsx`). Falls back seamlessly to `localStorage` until `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are set.
- **File Storage:** `functions/api/upload-url.ts` generates AWS SigV4 presigned PUT URLs for **Cloudflare R2** (10 GB free, \$0 egress).
- **Rate Limiting:** Upstash Redis REST limiter inside `functions/api/_crypto.ts` (fails open if unconfigured).
- **Emails:** Resend REST API inside `functions/api/send-email.ts`.
- **Payments (Dummy/Trial Mode Ready):** When `RAZORPAY_MODE=trial` or Razorpay keys are blank, `functions/api/create-order.ts` returns a signed trial order (`order_trial_...`) and `functions/api/verify-payment.ts` verifies it via Web Crypto HMAC-SHA256. Switch to real `rzp_test_` / `rzp_live_` keys anytime via env vars.
- **CI & Keep-Alive:** `.github/workflows/ci.yml` (tests + triple typecheck + build) and `.github/workflows/supabase-keepalive.yml` (cron every 3 days to prevent Supabase Free 7-day auto-pause).

See `.env.example` for every environment variable.

## Deploy to Vercel

This project is configured for Vercel via `vercel.json` (Vite build, TypeScript check, SPA rewrite fallback, security headers, and static asset caching).

### Option 1: Git Integration (recommended)
1. Push this repository to GitHub (`origin` is already configured).
2. In the [Vercel Dashboard](https://vercel.com/new), import the repository.
3. Keep the detected defaults — `vercel.json` automatically configures `installCommand`, `buildCommand`, and `outputDirectory`.
4. Click **Deploy**.

### Option 2: Vercel CLI
```bash
vercel login
vercel          # preview deployment
vercel --prod   # production deployment
```

## Razorpay Test Mode Setup

Serverless endpoints are implemented in `api/create-order.ts` and `api/verify-payment.ts` (HMAC-SHA256 signature verification via `api/_signature.ts`) and wired into `src/components/CartDrawer.tsx` via `src/utils/razorpay.ts`.

1. Copy `.env.example` to `.env.local` (already created locally and gitignored) and fill in your Test Mode keys from **Razorpay Dashboard → Test Mode → Account & Settings → API Keys**:
   - `RAZORPAY_KEY_ID` (server)
   - `RAZORPAY_KEY_SECRET` (server only — never prefix with `VITE_`)
   - `VITE_RAZORPAY_KEY_ID` (optional client Key ID)
2. Add the same environment variables in **Vercel Dashboard → Project → Settings → Environment Variables**.
3. Run `vercel dev` locally (plain `npm run dev` does not serve `/api/*` functions), or deploy to a Vercel Preview URL.

> If `/api/create-order` is unavailable (e.g., running plain `npm run dev`) or keys are blank, checkout still lets you test using the built-in Demo Payment Simulator.

## Before Launch

1. Replace the placeholder `UDYAM-XX-00-0000000` in `src/components/AboutSection.tsx` and `src/components/Footer.tsx` with your official MSME Udyam Registration Number.
2. Replace `orders@layerlabs.example` in `src/components/Footer.tsx` with your real business email.
3. Connect the checkout and CAD quote forms to your payment gateway (e.g., Razorpay) and backend/email service.
