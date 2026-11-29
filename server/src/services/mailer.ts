import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

let transport: Transporter | null | undefined;

const getTransport = (): Transporter | null => {
  if (transport !== undefined) return transport;
  transport = env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
        // An unreachable mail server must not hold anything up for long.
        connectionTimeout: 5_000,
        greetingTimeout: 5_000,
        socketTimeout: 10_000,
      })
    : null;
  return transport;
};

/** Everything a user typed is escaped before it goes into an HTML email. */
export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Never throws. Email is a convenience; the same information is always visible in the portal. */
const send = async (mail: Mail): Promise<void> => {
  try {
    const t = getTransport();
    if (!t) {
      // No SMTP configured: show the email in the server console (development only content).
      console.log(`[mail] SMTP not configured, not sent. Subject: ${mail.subject}`);
      if (env.NODE_ENV !== 'production') console.log(mail.text);
      return;
    }
    await t.sendMail({ from: env.SMTP_FROM, ...mail });
  } catch (err) {
    // Log the reason only, never the recipient or the content.
    console.warn('[mail] delivery failed:', (err as { code?: string })?.code ?? 'unknown error');
  }
};

const footer = 'You receive this because you have an account on Resume Analyzer. Nothing is shared without your decision.';

export const sendContactRequestEmail = async (
  to: string,
  d: { companyName: string; jobTitle: string; message: string }
): Promise<void> => {
  const link = `${env.CLIENT_URL}/candidate/requests`;
  await send({
    to,
    subject: `${d.companyName} would like to contact you`,
    text:
      `${d.companyName} would like to contact you about the role "${d.jobTitle}".\n\n` +
      `Their message:\n${d.message}\n\n` +
      `Nothing about you has been shared with them. Open ${link} to accept or decline.\n\n${footer}`,
    html:
      `<p><strong>${escapeHtml(d.companyName)}</strong> would like to contact you about the role ` +
      `<strong>${escapeHtml(d.jobTitle)}</strong>.</p>` +
      `<p>Their message:</p><blockquote>${escapeHtml(d.message).replace(/\n/g, '<br>')}</blockquote>` +
      `<p>Nothing about you has been shared with them. <a href="${escapeHtml(link)}">Accept or decline</a>.</p>` +
      `<p style="color:#666;font-size:12px">${escapeHtml(footer)}</p>`,
  });
};

/** The candidate's contact details are deliberately NOT in this email; they appear in the company portal. */
export const sendRequestAnsweredEmail = async (
  to: string,
  d: { jobTitle: string; accepted: boolean }
): Promise<void> => {
  const link = `${env.CLIENT_URL}/company/requests`;
  const verdict = d.accepted
    ? 'A candidate accepted your contact request. Their contact details are now visible in your portal.'
    : 'A candidate declined your contact request.';
  await send({
    to,
    subject: d.accepted ? `Contact request accepted: ${d.jobTitle}` : `Contact request declined: ${d.jobTitle}`,
    text: `${verdict}\n\nRole: ${d.jobTitle}\nOpen ${link} to see your requests.\n\n${footer}`,
    html:
      `<p>${escapeHtml(verdict)}</p><p>Role: <strong>${escapeHtml(d.jobTitle)}</strong></p>` +
      `<p><a href="${escapeHtml(link)}">Open your requests</a></p>` +
      `<p style="color:#666;font-size:12px">${escapeHtml(footer)}</p>`,
  });
};
