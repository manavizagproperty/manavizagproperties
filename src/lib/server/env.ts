import "server-only";

export const isProduction = process.env.NODE_ENV === "production";

/**
 * OTP codes may be shown in the browser (instead of being sent) only when no SMS/email provider is
 * configured AND either we're in development, or a demo deployment explicitly opts in with
 * OTP_DEMO_MODE=true. Never enable OTP_DEMO_MODE for a real launch: anyone could verify any number.
 */
export const otpDevMode = isProduction ? process.env.OTP_DEMO_MODE === "true" : process.env.OTP_DEV_MODE !== "false";

let warned = false;
export function authSecret(): string {
  const s = process.env.AUTH_SECRET?.trim();
  if (s && s.length >= 16) return s;
  if (isProduction) throw new Error("AUTH_SECRET must be set (at least 16 characters) in production.");
  if (!warned) {
    console.warn("[auth] AUTH_SECRET is not set — using an insecure development secret.");
    warned = true;
  }
  return "mana-vizag-dev-secret-do-not-use-in-production";
}

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "http://localhost:2056").replace(/\/$/, "");

export const integrations = {
  email: () => Boolean(process.env.RESEND_API_KEY),
  sms: () =>
    (process.env.SMS_PROVIDER === "twilio" &&
      Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER)) ||
    (process.env.SMS_PROVIDER === "msg91" && Boolean(process.env.MSG91_AUTH_KEY)),
  whatsapp: () =>
    Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_TEMPLATE_NAME),
  google: () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  supabaseStorage: () =>
    process.env.STORAGE_DRIVER === "supabase" && Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
};
