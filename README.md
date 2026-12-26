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

## Before Launch

1. Replace the placeholder `UDYAM-XX-00-0000000` in `src/components/AboutSection.tsx` and `src/components/Footer.tsx` with your official MSME Udyam Registration Number.
2. Replace `orders@layerlabs.example` in `src/components/Footer.tsx` with your real business email.
3. Connect the checkout and CAD quote forms to your payment gateway (e.g., Razorpay) and backend/email service.
