/** Shared HTML mail layout for Clok It / Red Face. Inline styles for Gmail and Apple Mail. */
import { BRAND } from "./brand.js";

const SITE = BRAND.siteUrl;
const LOGO = BRAND.logoLargeUrl;
const FROM = BRAND.supportEmail;

export function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function escapeAttr(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

export function mailShell({ preheader = "", title = BRAND.product, bodyHtml = "", footerNote = "" }) {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <title>${escapeHtml(title)}</title>
  <!--[if mso]><style>body,table,td{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#070709;color:#f6f4f2;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070709;margin:0;padding:0;">
    <tr>
      <td align="center" style="padding:28px 16px 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#111114;border:1px solid rgba(255,255,255,.10);border-radius:24px;overflow:hidden;">
          <tr>
            <td style="padding:0;background:linear-gradient(180deg,rgba(255,42,58,.28),transparent 72%);">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="padding:28px 28px 8px;">
                    <img src="${LOGO}" width="160" height="107" alt="${escapeAttr(BRAND.product)}" style="display:block;border:0;width:160px;height:auto;background:transparent;">
                    <div style="margin-top:14px;font-family:'Avenir Next','Segoe UI',Arial,sans-serif;font-size:18px;letter-spacing:.04em;color:#f6f4f2;font-weight:700;">Clok <span style="color:#ff2a3a;">It</span></div>
                    <div style="margin-top:6px;font-family:'Avenir Next','Segoe UI',Arial,sans-serif;font-size:10px;letter-spacing:.16em;color:#b7b1ab;">${escapeHtml(BRAND.poweredBy)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 8px;font-family:'Avenir Next','Segoe UI',Arial,sans-serif;color:#f6f4f2;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 28px;font-family:'Avenir Next','Segoe UI',Arial,sans-serif;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid rgba(255,255,255,.10);">
                <tr>
                  <td style="padding-top:20px;font-size:12px;line-height:1.6;color:#8f8880;">
                    ${footerNote || `<p style="margin:0 0 8px;">${escapeHtml(BRAND.company)} · ${FROM}</p>`}
                    <p style="margin:0;"><a href="${SITE}" style="color:#ff2a3a;text-decoration:none;">${escapeHtml(BRAND.siteName)}</a> · © ${year}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function ctaButton(href, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 8px;">
    <tr>
      <td align="center" bgcolor="#ff2a3a" style="border-radius:16px;background:#ff2a3a;">
        <a href="${escapeAttr(href)}" style="display:inline-block;padding:14px 22px;font-family:'Avenir Next','Segoe UI',Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:16px;">${escapeHtml(label)}</a>
      </td>
    </tr>
  </table>`;
}

export function metaRow(label, value) {
  return `<tr>
    <td style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13px;color:#8f8880;width:34%;vertical-align:top;">${escapeHtml(label)}</td>
    <td style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px;color:#f6f4f2;vertical-align:top;">${value}</td>
  </tr>`;
}

export function verificationMailHtml({ companyName, link }) {
  const name = escapeHtml(companyName);
  const body = `
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#ff2a3a;">Email verification</p>
    <h1 style="margin:0 0 14px;font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:#f6f4f2;">Confirm ownership for ${name}</h1>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.55;color:#b7b1ab;">Tap the button to verify the owner email for this business on ${escapeHtml(BRAND.product)}. This step only confirms the address. It does not unlock operations by itself.</p>
    ${ctaButton(link, "Verify email")}
    <p style="margin:16px 0 0;font-size:13px;line-height:1.55;color:#8f8880;">Or open this link:<br><a href="${escapeAttr(link)}" style="color:#ff2a3a;word-break:break-all;">${escapeHtml(link)}</a></p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:18px;">
      <tr>
        <td style="padding:18px 18px 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8f8880;">Next steps</td>
      </tr>
      <tr>
        <td style="padding:0 18px 18px;">
          <ol style="margin:0;padding-left:18px;color:#b7b1ab;font-size:14px;line-height:1.65;">
            <li style="margin-bottom:8px;">Sign in at ${escapeHtml(BRAND.siteName)}/login with this email.</li>
            <li style="margin-bottom:8px;">Pay business setup (R15,000 / $850) on Paystack unless this is a Red Face account.</li>
            <li style="margin-bottom:8px;">Package includes NFC cards, business cards, Google review kit, QR clock-in, and monthly employee time plus salary reports.</li>
            <li>Red Face verifies the business and unlocks live stations.</li>
          </ol>
        </td>
      </tr>
    </table>
    <p style="margin:22px 0 0;font-size:13px;line-height:1.55;color:#8f8880;">If you did not register ${name}, ignore this message.</p>
  `;
  return mailShell({
    preheader: `Verify ${companyName} on ${BRAND.product}`,
    title: `Verify your email for ${companyName}`,
    bodyHtml: body,
  });
}

export function signupAlertMailHtml({ companyName, ownerName, email, businessType, reviewLink }) {
  const type = businessType === "sole" ? "Sole proprietor" : "CIPC company";
  const body = `
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#ff2a3a;">New application</p>
    <h1 style="margin:0 0 14px;font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:#f6f4f2;">${escapeHtml(companyName)}</h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;color:#b7b1ab;">A business submitted a ${escapeHtml(BRAND.product)} application. Review documents, payment, and unlock when ready.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${metaRow("Owner", escapeHtml(ownerName))}${metaRow("Email", escapeHtml(email))}${metaRow("Type", escapeHtml(type))}</table>
    ${ctaButton(reviewLink, "Open review desk")}
  `;
  return mailShell({
    preheader: `New application: ${companyName}`,
    title: `New business application: ${companyName}`,
    bodyHtml: body,
  });
}

export function adminLinkMailHtml({ link, email }) {
  const body = `
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#ff2a3a;">Platform admin</p>
    <h1 style="margin:0 0 14px;font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:#f6f4f2;">Sign in to the review desk</h1>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.55;color:#b7b1ab;">This link signs in <strong style="color:#f6f4f2;">${escapeHtml(email)}</strong> for platform approvals only. It does not open a company workspace.</p>
    ${ctaButton(link, "Open admin desk")}
    <p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#8f8880;">Company login stays at <a href="${SITE}/login" style="color:#ff2a3a;text-decoration:none;">/login</a>. If you did not ask for this, ignore the email.</p>
  `;
  return mailShell({
    preheader: `${BRAND.product} platform admin sign-in`,
    title: `${BRAND.product} platform admin sign-in`,
    bodyHtml: body,
  });
}

export function paymentReceivedMailHtml({ companyName, amountLabel, reference, reviewPending = true }) {
  const body = `
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#ff2a3a;">Payment received</p>
    <h1 style="margin:0 0 14px;font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:#f6f4f2;">Setup paid for ${escapeHtml(companyName)}</h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;color:#b7b1ab;">Paystack confirmed your Clok It business setup payment. Keep this email as your receipt.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${metaRow("Amount", escapeHtml(amountLabel))}
      ${metaRow("Reference", escapeHtml(reference || "Paystack"))}
      ${metaRow("Next step", reviewPending ? "Red Face reviews documents and unlocks the workspace." : "Workspace access continues.")}
    </table>
    ${ctaButton(`${SITE}/login`, "Open business login")}
    <p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#8f8880;">You do not need to forward this receipt unless Red Face asks for it. Payment is already recorded on your company account.</p>
  `;
  return mailShell({
    preheader: `Payment received · ${companyName}`,
    title: `Payment received · ${companyName}`,
    bodyHtml: body,
  });
}

export function opsAlertMailHtml({ companyName, title, summary, rows = [], ctaHref = "", ctaLabel = "Open Clok It" }) {
  const meta = rows.map(([label, value]) => metaRow(label, escapeHtml(value))).join("");
  const body = `
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#ff2a3a;">Operations alert</p>
    <h1 style="margin:0 0 14px;font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:#f6f4f2;">${escapeHtml(title)}</h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;color:#b7b1ab;">${escapeHtml(summary)}</p>
    ${meta ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${meta}</table>` : ""}
    ${ctaHref ? ctaButton(ctaHref, ctaLabel) : ""}
    <p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#8f8880;">${escapeHtml(companyName)} · Alerts are opt-in under Settings.</p>
  `;
  return mailShell({
    preheader: title,
    title,
    bodyHtml: body,
  });
}

/** Monthly company report email / printable companion. */
export function reportMailHtml({ companyName, periodLabel, summaryRows = [], bodyHtml = "", ctaHref = "", ctaLabel = "Open reports" }) {
  const rows = summaryRows.map(([label, value]) => metaRow(label, escapeHtml(value))).join("");
  const body = `
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#ff2a3a;">Monthly report</p>
    <h1 style="margin:0 0 8px;font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:#f6f4f2;">${escapeHtml(companyName)}</h1>
    <p style="margin:0 0 18px;font-size:15px;color:#b7b1ab;">${escapeHtml(periodLabel)}</p>
    ${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:18px;">${rows}</table>` : ""}
    ${bodyHtml}
    ${ctaHref ? ctaButton(ctaHref, ctaLabel) : ""}
  `;
  return mailShell({
    preheader: `${companyName} · ${periodLabel}`,
    title: `${companyName} · ${periodLabel}`,
    bodyHtml: body,
  });
}
