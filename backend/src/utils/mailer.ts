import nodemailer from "nodemailer";
import { config } from "../config.js";
import { emailPlainText } from "./emailContent.js";

const host = process.env.SMTP_HOST;
const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const from = process.env.SMTP_FROM ?? "Wanzami <no-reply@wanzami.com>";

const transporter =
  host && user && pass
    ? nodemailer.createTransport({
        host,
        port,
        auth: { user, pass },
        secure: port === 465,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      })
    : null;

// Email is best-effort everywhere it's called from (signup, verification,
// welcome, receipts, etc.) — a slow or down SMTP server must never hang or
// crash the request that triggered it, so this never throws. Callers that
// don't check the return value are safe by default; callers that need to
// know about failures (e.g. bulk campaign sends) can check `ok`.
export const sendEmail = async (options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  inReplyTo?: string;
  references?: string[];
  headers?: Record<string, string>;
  strict?: boolean;
}): Promise<{ ok: boolean; error?: string; messageId?: string; uncertain?: boolean }> => {
  if (!transporter) {
    if (options.strict) return { ok: false, error: "SMTP is not configured" };
    console.log(
      `[MAILER MOCK] To: ${options.to}\nSubject: ${options.subject}\n${options.html}`
    );
    return { ok: true };
  }
  try {
    const info = await transporter.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text ?? emailPlainText(options.html),
      replyTo: options.replyTo,
      inReplyTo: options.inReplyTo,
      references: options.references,
      headers: options.headers,
    });
    if (options.strict && info.rejected?.length) return { ok: false, uncertain: Boolean(info.accepted?.length), error: "SMTP rejected one or more recipients. Check Sent before sending again." };
    if (options.strict && !info.accepted?.length) return { ok: false, error: "SMTP did not accept the recipient" };
    return { ok: true, messageId: info.messageId };
  } catch (err: any) {
    const message = err?.message ?? String(err);
    console.error(`[MAILER] Failed to send to ${options.to}:`, message);
    return { ok: false, error: message, uncertain: err?.command === "DATA" || ["ETIMEDOUT", "ECONNECTION", "ESOCKET"].includes(err?.code) };
  }
};

export const smtpReady = () => Boolean(transporter);
export const mailboxAddress = () => (process.env.SMTP_FROM?.match(/<([^>]+)>/)?.[1] || process.env.SMTP_USER || "").trim();
/**
 * For the status watchdog: can we log in to the mail server? Returns null when SMTP is not
 * configured (mail is mocked), so "not set up" is not reported as an outage.
 */
export const verifySmtp = async (): Promise<boolean | null> => {
  if (!transporter) return null;
  await transporter.verify();
  return true;
};
