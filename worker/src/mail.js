import { BRAND } from "./brand.js";
import {
  adminLinkMailHtml,
  escapeHtml,
  opsAlertMailHtml,
  paymentReceivedMailHtml,
  reportMailHtml,
  signupAlertMailHtml,
  verificationMailHtml,
} from "./mail-templates.js";

const DEFAULT_MAILBOX = "AC78ebed25f1b4f40d44628f942c9b";
const DEFAULT_FROM = BRAND.supportEmail;

export async function sendVerificationEmail(env, { to, companyName, link }) {
  const text = [
    `Hello,`,
    "",
    `Please verify the email for ${companyName} on ${BRAND.product}.`,
    "",
    "1. Open this link to confirm your email:",
    link,
    "",
    `2. Then sign in at ${BRAND.siteUrl}/login`,
    "3. Pay business setup (R15,000 / $850) for up to 10 employees on Paystack unless this is a Red Face account.",
    "4. Monthly maintenance is compulsory (R2,000 for 10 employees = R200 each). Package includes NFC access card, business card, Google review card, QR clock-in, and monthly time plus salary reports. Extra employees add R200 / month each.",
    "5. Wait for Red Face to verify and unlock clocking.",
    "",
    "This link only verifies your email. It does not open the workspace by itself.",
    "If you did not register this business, ignore this message.",
    "",
    BRAND.company,
    DEFAULT_FROM,
  ].join("\n");
  await mailApiSend(env, {
    to,
    displayName: BRAND.product,
    subject: `Verify your email for ${companyName}`,
    text,
    html: verificationMailHtml({ companyName, link }),
  });
}

export async function sendSignupAlert(env, { companyName, ownerName, email, businessType, reviewLink }) {
  if (!env.MAIL_API_TOKEN) return;
  const text = [
    `A business submitted a ${BRAND.product} application.`,
    "",
    `Business: ${companyName}`,
    `Owner: ${ownerName}`,
    `Email: ${email}`,
    `Type: ${businessType === "sole" ? "Sole proprietor" : "CIPC company"}`,
    "",
    "Review and approve:",
    reviewLink,
    "",
    BRAND.company,
  ].join("\n");
  await mailApiSend(env, {
    to: DEFAULT_FROM,
    displayName: `${BRAND.companyShort} Workforce`,
    subject: `New business application: ${companyName}`,
    text,
    html: signupAlertMailHtml({ companyName, ownerName, email, businessType, reviewLink }),
  });
}

export async function sendPaymentReceivedEmail(env, { to, companyName, amountLabel, reference }) {
  const text = [
    `Payment received for ${companyName} on ${BRAND.product}.`,
    "",
    `Amount: ${amountLabel}`,
    `Reference: ${reference || "Paystack"}`,
    "",
    "Red Face will review documents and unlock the workspace.",
    `Sign in: ${BRAND.siteUrl}/login`,
    "",
    "Keep this email as your receipt. You do not need to forward it unless asked.",
    "",
    BRAND.company,
  ].join("\n");
  await mailApiSend(env, {
    to,
    displayName: BRAND.product,
    subject: `Payment received · ${companyName}`,
    text,
    html: paymentReceivedMailHtml({ companyName, amountLabel, reference, reviewPending: true }),
  });
}

export async function sendOpsAlert(env, {
  to,
  companyName,
  title,
  summary,
  rows = [],
  ctaHref = "",
  ctaLabel = "Open Clok It",
}) {
  if (!env.MAIL_API_TOKEN) return;
  const text = [
    title,
    "",
    summary,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    ctaHref || "",
    "",
    BRAND.company,
  ].join("\n");
  await mailApiSend(env, {
    to,
    displayName: BRAND.product,
    subject: title,
    text,
    html: opsAlertMailHtml({ companyName, title, summary, rows, ctaHref, ctaLabel }),
  });
}

export async function sendMonthlyReportEmail(env, { to, companyName, periodLabel, summaryRows, reportUrl }) {
  const text = [
    `${companyName} · ${periodLabel}`,
    "",
    ...summaryRows.map(([label, value]) => `${label}: ${value}`),
    "",
    reportUrl ? `Open reports: ${reportUrl}` : "",
    "",
    BRAND.company,
  ].join("\n");
  await mailApiSend(env, {
    to,
    displayName: BRAND.product,
    subject: `${companyName} · ${periodLabel}`,
    text,
    html: reportMailHtml({
      companyName,
      periodLabel,
      summaryRows,
      ctaHref: reportUrl,
      ctaLabel: "Open reports in Clok It",
    }),
  });
}

export async function sendAdminLink(env, { link, email = DEFAULT_FROM }) {
  const to = String(email || DEFAULT_FROM).trim().toLowerCase() || DEFAULT_FROM;
  const text = [
    `Open the ${BRAND.product} platform admin desk.`,
    "",
    `This link signs in ${to} for platform approvals only. It does not open the company workspace.`,
    "",
    link,
    "",
    "Company login stays at /login.",
    "",
    "If you did not ask for this, ignore the email.",
    "",
    BRAND.company,
  ].join("\n");
  await mailApiSend(env, {
    to,
    displayName: `${BRAND.companyShort} Workforce`,
    subject: `${BRAND.product} platform admin sign-in`,
    text,
    html: adminLinkMailHtml({ link, email: to }),
  });
}

async function mailApiSend(env, { to, displayName, subject, text, html }) {
  const token = env.MAIL_API_TOKEN;
  const mailboxId = env.MAIL_MAILBOX_ID || DEFAULT_MAILBOX;
  if (!token) {
    const error = new Error("Email sending is not configured.");
    error.status = 503;
    error.code = "mail_unconfigured";
    throw error;
  }
  const recipients = Array.isArray(to) ? to : [String(to).trim()];
  const response = await fetch(`https://api.mail.hostinger.com/api/v1/mailboxes/${encodeURIComponent(mailboxId)}/send`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      to: recipients,
      displayName,
      subject,
      text,
      ...(html ? { html } : {}),
    }),
  });
  if (response.status === 204 || response.ok) return;
  let detail = "";
  try {
    const payload = await response.json();
    detail = payload?.error || payload?.code || JSON.stringify(payload);
  } catch {
    detail = await response.text().catch(() => "");
  }
  const error = new Error(detail ? `Mail API rejected the message (${response.status}): ${detail}` : `Mail API rejected the message (${response.status}).`);
  error.status = 502;
  error.code = "mail_rejected";
  throw error;
}

export { escapeHtml };
