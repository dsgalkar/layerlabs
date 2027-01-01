# LayerLabs — AWS Amplify Gen 3 + Free Outsourced Services Guide (1,000 Users / Day)

This guide runs **LayerLabs** at **\$0/month in fixed infrastructure costs** using **AWS Amplify Gen 3** as your core platform plus free-tier outsourced services for every capability Amplify Gen 3 does not include.

---

## Architecture Overview

| Layer | Service | Cost / Free Quota | Est. Usage @ 1,000 Users/Day |
| :--- | :--- | :--- | :--- |
| **Frontend Hosting, WAF, HTTPS, CI/CD** | **AWS Amplify Gen 3** (Basic plan) | Free tier (auto-pauses unused backend; `backend resume` restores) | Easily handles 1,000 users/day (WebP images cut payload 94%: `4.4 MB → 261 kB`) |
| **Database + Auth + RLS + Data API** | **AWS Amplify Gen 3 Backend** (Managed PostgreSQL) | Included on Basic plan | ~30k visits/mo, <50 MB DB (catalog + orders) |
| **Product Images & `.STL`/`.OBJ`/`.3MF` Uploads** | **Cloudflare R2** *(or existing S3 bucket)* | **10 GB** storage, 10M reads/mo, 1M writes/mo, **\$0 egress** | ~3–5 GB/mo |
| **Payments, Webhooks, Presigned URLs & Email API** | **Cloudflare Pages Functions** (`functions/api/*`) | **100,000 req/day** free (10 ms CPU/req) + **Razorpay** trial/test/live | ~1,000–5,000 API calls/day |
| **Order & Status Emails** | **Resend Free** | **3,000 emails/mo** (100/day) | ~20–60 emails/day |
| **API Rate Limiting** | **Upstash Redis Free** | **500,000 commands/mo** (256 MB) | ~10k–30k cmds/mo |
| **Scheduled Jobs & CI** | **GitHub Actions** | Free on public repos / 2,000 min/mo private | CI + scheduled keep-alive / backups |
| **Error Tracking & Analytics** | **Sentry Free** + **Cloudflare Web Analytics** | Free developer quota | Well within free limits |
| **India Shipping & Labels** | **Shiprocket / Delhivery / India Post** | Pay per parcel (no monthly fee on base plans) | External order fulfillment |

---

## Files Already Created in This Repo

- [`amplify.jsonc`](../amplify.jsonc) — Amplify Gen 3 build config, `spa_fallback: "/index.html"`, and `backend.auth` (`emailAndPassword`).
- [`vite.config.ts`](../vite.config.ts) — Inlines `AMPLIFY_BACKEND_URL` & `AMPLIFY_BACKEND_PUBLISHABLE_KEY` at build time (no pinned `server.port` so `local run` works smoothly).
- [`migrations/20270101091000_init_layerlabs.sql`](../migrations/20270101091000_init_layerlabs.sql) — PostgreSQL schema (`admins`, `profiles`, `products`, `promo_codes`, `addresses`, `wishlist_items`, `orders`) with explicit `GRANT`s, RLS enabled, `(select auth.uid())`, and `text` owner IDs.
- [`migrations/20270101091001_seed_catalog.sql`](../migrations/20270101091001_seed_catalog.sql) — Reference catalog (8 articles with `.webp` images) and default promo codes (`LAYER10`, `MRS10`, `BULK15`), applied automatically on every branch.
- [`src/utils/amplifyBackend.ts`](../src/utils/amplifyBackend.ts) — Browser SDK wrapper (`@aws-amplifygen3/backend-client-js`) + `apiUrl()` helper for calling outsourced Cloudflare API routes (`VITE_API_BASE_URL`).
- [`src/utils/monitoring.ts`](../src/utils/monitoring.ts) — Zero-bloat optional error reporter hook wired into `ErrorBoundary`.
- [`functions/api/_middleware.ts`](../functions/api/_middleware.ts) — CORS middleware so your Amplify Gen 3 origin (`https://<app>.amplify.app`) can call Cloudflare Pages Functions securely via `ALLOWED_ORIGINS`.
- [`functions/api/*`](../functions/api/) — Web Crypto endpoints: `health`, `create-order` (dummy/trial Razorpay mode ready), `verify-payment`, `razorpay-webhook`, `upload-url` (R2 SigV4), `send-email` (Resend).

---

## Step-by-Step Setup

### Step 1 — Verify Your AWS Project & Selected Region
1. Confirm your project's **selected Region** in **AWS Settings** (`https://settings.aws.com/`) → **View all projects → Overview → Additional Info → Region** (or check `~/.aws/config`).
2. Keep all Regional AWS resources (if you add S3/SES/Lambda later) in that **selected Region** only. Avoid Lambda@Edge, CloudFormation StackSets, and cross-Region replication.
3. Verify your CLI session in PowerShell:
   ```powershell
   $env:AWS_PAGER = ""
   aws amplifygen3 app list
   ```

### Step 2 — Test Locally with Docker + Amplify Gen 3 Local Stack
```powershell
npm run build
aws amplifygen3 local run
```
- `local run` starts the local Postgres + Auth + Data API stack, applies `migrations/20270101091000_init_layerlabs.sql` and `migrations/20270101091001_seed_catalog.sql`, injects `AMPLIFY_BACKEND_URL` + `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, and launches Vite on a free port.
- Audit RLS policies with:
  ```powershell
  aws amplifygen3 local db lint --level error
  ```
- Note: Do not edit an applied migration file later (`checksum_mismatch`). Always create a new migration with `aws amplifygen3 local migration create --description "..."`.

### Step 3 — Deploy Preview to AWS Amplify Gen 3
```powershell
# Creates the app (first run), provisions backend Postgres + Auth, applies migrations, and deploys Vite dist/
aws amplifygen3 deploy
```
*(Wait for deployment to finish — first backend creation can take several minutes while Postgres initializes. Use the exact `Visit:` URL printed by the CLI.)*

When you are ready for production (**confirm before running**):
```powershell
aws amplifygen3 deploy -e production
```

### Step 4 — Promote Your First Admin User (After Verified Sign-Up)
Admin access uses the `public.admins` table (never JWT claims). First sign up your email on the live site and verify it, then run:
```powershell
$u = aws amplifygen3 backend user get --env preview --email you@yourdomain.com --output json | ConvertFrom-Json
if ($u.EmailVerified -ne $true) { throw "Email is not verified yet" }
aws amplifygen3 db query "insert into public.admins (user_id) values ('$($u.Id)')" --env preview
```
*(Repeat with `--env production` once production is deployed.)*

### Step 5 — Deploy Free Outsourced API (`functions/api/*`) on Cloudflare Pages
1. Create a free Cloudflare account → **Workers & Pages → Create → Pages → Connect GitHub** (`dsgalkar/layerlabs`).
2. Build settings:
   - Build command: `npm run build`
   - Output directory: `dist`
   - *(Note: `public/_routes.json` restricts Functions strictly to `/api/*` so static assets never eat your 100k/day quota.)*
3. Set these **Cloudflare Pages Environment Variables**:
   - `ALLOWED_ORIGINS` = `https://<your-preview-url>,https://<your-prod-url>` *(exact origins from Amplify CLI output)*
   - `RAZORPAY_MODE` = `trial` *(keeps dummy/trial payment API active until you have real keys)*
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL` *(create free R2 bucket `layerlabs-uploads`)*
   - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` *(free Upstash Redis database)*
   - `RESEND_API_KEY`, `RESEND_FROM_EMAIL` *(free Resend account)*
4. Back in **AWS Amplify Gen 3**, point the frontend to that API URL:
   ```powershell
   aws amplifygen3 var set VITE_API_BASE_URL --value "https://<your-cf-pages-domain>" --env preview
   aws amplifygen3 deploy
   ```
   *(Never store `RAZORPAY_KEY_SECRET`, `R2_SECRET_ACCESS_KEY`, `UPSTASH_REDIS_REST_TOKEN`, or `RESEND_API_KEY` in `VITE_*` variables!)*

### Step 6 — Optional: Connect Existing Amazon S3 Instead of Cloudflare R2
If you prefer keeping storage inside AWS in your **selected Region** (create the bucket first in S3):
```powershell
aws amplifygen3 integration connect s3 --name layerlabs_uploads --id <your-bucket-name> --env preview
```

### Step 7 — Custom Sender Email & Analytics (Free)
- **Auth email sender:** To replace Amplify Gen 3's shared no-reply address, configure `platform.customEmail.smtp` in `amplify.jsonc` using Resend's SMTP credentials.
- **Analytics:** Add the **Cloudflare Web Analytics** `<script>` snippet (zero cookies, free) in `index.html`.
- **Error Tracking:** Add `VITE_SENTRY_DSN` in Amplify Gen 3 env vars once you create a free Sentry project.

### Step 8 — Launch Checklist (Before Taking Real Money)
- Replace `UDYAM-XX-00-0000000` in `src/components/AboutSection.tsx` & `src/components/Footer.tsx`.
- Replace `orders@layerlabs.example` in `src/components/Footer.tsx`.
- Add required policy pages (**Contact, Privacy, Terms, Refund/Cancellation, Shipping**).
- Switch `RAZORPAY_MODE=trial` to real `rzp_test_` / `rzp_live_` keys (Razorpay **Individual / Unregistered Business** supports no-GSTIN onboarding with PAN + Aadhaar + matching bank account), and add webhook URL `https://<your-cf-pages-domain>/api/razorpay-webhook`.
- Connect **Shiprocket / Delhivery** manually or via webhook for pan-India shipping labels.
- Remember: if an Amplify Gen 3 Basic-plan backend pauses due to zero activity, wake it with:
  ```powershell
  aws amplifygen3 backend resume --env production
  ```
