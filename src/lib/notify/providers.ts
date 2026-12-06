import "server-only";
import { SITE } from "@/lib/constants";
import { integrations, siteUrl } from "@/lib/server/env";

export interface SendResult {
  status: "sent" | "failed" | "not_configured";
  provider?: string;
  error?: string;
}

const TIMEOUT = 10_000;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function emailLayout(title: string, bodyHtml: string, link?: string): string {
  const button = link
    ? `<p style="margin:28px 0 8px"><a href="${siteUrl}${link}" style="background:#A8E0D6;color:#06201B;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">Open in Mana Vizag Properties</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F5FAF9;font-family:Manrope,Segoe UI,Arial,sans-serif;color:#06201B">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:20px"><tr>
<td style="padding-right:10px;vertical-align:middle"><img src="${siteUrl}/logo-96.png" width="40" height="40" alt="" style="display:block;border:0"></td>
<td style="font-weight:800;font-size:18px;vertical-align:middle">${SITE.name}</td>
</tr></table>
<div style="background:#fff;border:1px solid #DCE8E5;border-radius:16px;padding:28px">
<h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#2C4540">${bodyHtml}</div>${button}
</div>
<p style="font-size:12px;color:#5B7570;margin-top:20px">You received this because of activity on your ${SITE.name} account. Manage notification preferences in your dashboard.</p>
</div></body></html>`;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<SendResult> {
  if (!integrations.email()) return { status: "not_configured", provider: "resend" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || `${SITE.name} <onboarding@resend.dev>`,
        to: [to],
        subject,
        html: html.startsWith("<!doctype") ? html : emailLayout(subject, html),
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) return { status: "failed", provider: "resend", error: `${res.status} ${(await res.text()).slice(0, 300)}` };
    return { status: "sent", provider: "resend" };
  } catch (e) {
    return { status: "failed", provider: "resend", error: String(e).slice(0, 300) };
  }
}

/** `to` is +91XXXXXXXXXX */
export async function sendSms(to: string, text: string, opts: { otp?: string } = {}): Promise<SendResult> {
  if (!integrations.sms()) return { status: "not_configured", provider: process.env.SMS_PROVIDER || "sms" };
  const provider = process.env.SMS_PROVIDER!;
  try {
    let res: Response;
    if (provider === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID!;
      res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM_NUMBER!, Body: text }),
        signal: AbortSignal.timeout(TIMEOUT),
      });
    } else {
      // MSG91 (India): OTPs via the OTP API, other messages via a DLT-approved Flow template with {{var1}}.
      const mobile = to.replace(/\D/g, "");
      if (opts.otp && process.env.MSG91_OTP_TEMPLATE_ID) {
        const u = new URL("https://control.msg91.com/api/v5/otp");
        u.searchParams.set("template_id", process.env.MSG91_OTP_TEMPLATE_ID);
        u.searchParams.set("mobile", mobile);
        u.searchParams.set("otp", opts.otp);
        res = await fetch(u, { method: "POST", headers: { authkey: process.env.MSG91_AUTH_KEY! }, signal: AbortSignal.timeout(TIMEOUT) });
      } else if (process.env.MSG91_NOTIFY_TEMPLATE_ID) {
        res = await fetch("https://control.msg91.com/api/v5/flow", {
          method: "POST",
          headers: { authkey: process.env.MSG91_AUTH_KEY!, "Content-Type": "application/json" },
          body: JSON.stringify({
            template_id: process.env.MSG91_NOTIFY_TEMPLATE_ID,
            short_url: "0",
            recipients: [{ mobiles: mobile, var1: text.slice(0, 160) }],
          }),
          signal: AbortSignal.timeout(TIMEOUT),
        });
      } else {
        return { status: "not_configured", provider: "msg91", error: "MSG91 template id missing" };
      }
    }
    if (!res.ok) return { status: "failed", provider, error: `${res.status} ${(await res.text()).slice(0, 300)}` };
    return { status: "sent", provider };
  } catch (e) {
    return { status: "failed", provider, error: String(e).slice(0, 300) };
  }
}

/** Meta WhatsApp Cloud API — business-initiated message using an approved template with one body variable. */
export async function sendWhatsApp(to: string, text: string): Promise<SendResult> {
  if (!integrations.whatsapp()) return { status: "not_configured", provider: "whatsapp_cloud" };
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.replace(/\D/g, ""),
        type: "template",
        template: {
          name: process.env.WHATSAPP_TEMPLATE_NAME,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
          components: [{ type: "body", parameters: [{ type: "text", text: text.slice(0, 1000) }] }],
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) return { status: "failed", provider: "whatsapp_cloud", error: `${res.status} ${(await res.text()).slice(0, 300)}` };
    return { status: "sent", provider: "whatsapp_cloud" };
  } catch (e) {
    return { status: "failed", provider: "whatsapp_cloud", error: String(e).slice(0, 300) };
  }
}

export { escapeHtml };
