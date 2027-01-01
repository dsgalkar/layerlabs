import { isDummyRazorpayMode, jsonResponse, type CfContext } from './_crypto';

export const onRequestGet = ({ env }: CfContext) => {
  return jsonResponse({
    ok: true,
    timestamp: new Date().toISOString(),
    razorpayMode: isDummyRazorpayMode(env) ? 'trial' : (env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') ? 'test' : 'live'),
    supabaseConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
    r2Configured: Boolean(env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME),
    upstashConfigured: Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN),
    resendConfigured: Boolean(env.RESEND_API_KEY),
  });
};
