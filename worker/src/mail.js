import { connect } from "cloudflare:sockets";

const encoder = new TextEncoder();

export async function sendVerificationEmail(env, { to, companyName, link }) {
  const user = env.SMTP_USER || "info@redface.co.za";
  const password = env.SMTP_PASSWORD;
  if (!password) {
    const error = new Error("Email sending is not configured.");
    error.status = 503;
    error.code = "mail_unconfigured";
    throw error;
  }
  const text = [
    `Hello,`,
    "",
    `Please verify the email for ${companyName} on Try Clock In.`,
    "",
    "1. Open this link to confirm your email:",
    link,
    "",
    "2. Then sign in at https://tryclockin.co.za/login",
    "3. Pay business setup (R15,000 / $850) on Paystack unless this is a Red Face account.",
    "4. Package includes NFC access cards, business cards, Google review kit, QR clock-in, and monthly employee time plus salary reports with maintenance.",
    "5. Wait for Red Face to verify and unlock clocking.",
    "",
    "This link only verifies your email. It does not open the workspace by itself.",
    "If you did not register this business, ignore this message.",
    "",
    "Red Face (Pty) Ltd",
    "info@redface.co.za",
  ].join("\r\n");
  await smtpSend({
    user,
    password,
    from: `Try Clock In <${user}>`,
    to,
    subject: `Verify your email for ${companyName}`,
    text,
  });
}

export async function sendSignupAlert(env, { companyName, ownerName, email, businessType, reviewLink }) {
  const user = env.SMTP_USER || "info@redface.co.za";
  const password = env.SMTP_PASSWORD;
  if (!password) return;
  const text = [
    "A business submitted a Try Clock In application.",
    "",
    `Business: ${companyName}`,
    `Owner: ${ownerName}`,
    `Email: ${email}`,
    `Type: ${businessType === "sole" ? "Sole proprietor" : "CIPC company"}`,
    "",
    "Review and approve:",
    reviewLink,
    "",
    "Red Face (Pty) Ltd",
  ].join("\r\n");
  await smtpSend({
    user,
    password,
    from: `Red Face Workforce <${user}>`,
    to: "info@redface.co.za",
    subject: `New business application: ${companyName}`,
    text,
  });
}

export async function sendAdminLink(env, { link, email = "info@redface.co.za" }) {
  const user = env.SMTP_USER || "info@redface.co.za";
  const password = env.SMTP_PASSWORD;
  const to = String(email || "info@redface.co.za").trim().toLowerCase() || "info@redface.co.za";
  if (!password) {
    const error = new Error("Email sending is not configured.");
    error.status = 503;
    error.code = "mail_unconfigured";
    throw error;
  }
  const text = [
    "Open the Try Clock In platform admin desk.",
    "",
    `This link signs in ${to} for platform approvals only. It does not open the company workspace.`,
    "",
    link,
    "",
    "Company login stays at /login.",
    "",
    "If you did not ask for this, ignore the email.",
    "",
    "Red Face (Pty) Ltd",
  ].join("\r\n");
  await smtpSend({
    user,
    password,
    from: `Red Face Workforce <${user}>`,
    to,
    subject: "Try Clock In platform admin sign-in",
    text,
  });
}

async function smtpSend({ user, password, from, to, subject, text }) {
  const socket = connect({ hostname: "smtp.hostinger.com", port: 465 }, { secureTransport: "on" });
  const writer = socket.writable.getWriter();
  const reader = socket.readable.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  async function reply() {
    while (!buffer.split("\r\n").some((line) => /^\d{3} /.test(line))) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
    }
    const lines = buffer.split("\r\n");
    const end = lines.findIndex((line) => /^\d{3} /.test(line));
    const message = lines.slice(0, end + 1);
    buffer = lines.slice(end + 1).join("\r\n");
    const code = Number(message.at(-1)?.slice(0, 3) || 0);
    if (code >= 400 || !code) throw new Error(`Mail server rejected the message (${code}).`);
    return code;
  }

  async function command(line) {
    if (line != null) await writer.write(encoder.encode(`${line}\r\n`));
    return reply();
  }

  try {
    await command(null);
    await command("EHLO tryclockin.redface.co.za");
    await command("AUTH LOGIN");
    await command(btoa(user));
    await command(btoa(password));
    await command(`MAIL FROM:<${user}>`);
    await command(`RCPT TO:<${to}>`);
    await command("DATA");
    const messageId = `<${crypto.randomUUID()}@redface.co.za>`;
    const body = [
      `From: ${from}`,
      `To: ${to}`,
      `Reply-To: ${user}`,
      `Message-ID: ${messageId}`,
      `Date: ${new Date().toUTCString()}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
      text.replace(/^\./gm, ".."),
      ".",
    ].join("\r\n");
    await command(body);
    await command("QUIT");
  } finally {
    try { await writer.close(); } catch { /* socket already closed */ }
    try { await reader.cancel(); } catch { /* socket already closed */ }
  }
}
