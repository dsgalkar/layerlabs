import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    // Inlined at build time for AWS Amplify Gen 3 browser client (@aws-amplifygen3/backend-client-js).
    // Safe for browser bundles: only grants `anon` (or signed-in user's JWT) protected by Postgres RLS.
    // Never inline service_role keys or Razorpay secrets here.
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(
      process.env.AMPLIFY_BACKEND_URL ?? ''
    ),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''
    ),
  },
  // Intentionally omit `server.port` so `aws amplifygen3 local run` can allocate a free port cleanly.
});
