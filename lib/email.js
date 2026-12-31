// Server-side transactional email for password resets.
// Provider selection by env (first configured wins):
//   1. Resend API   — RESEND_API_KEY (+ optional EMAIL_FROM)
//   2. SMTP         — SMTP_HOST / SMTP_USER / SMTP_PASS
//                     (+ optional SMTP_PORT, SMTP_SECURE, EMAIL_FROM)
// With neither configured, sending is skipped with a server-side warning
// only — callers still return the enumeration-safe generic response, and
// the reset token/link is never returned to the client or logged.

export const emailConfigured = () =>
  Boolean((process.env.RESEND_API_KEY || '').trim()) ||
  Boolean(
    (process.env.SMTP_HOST || '').trim() &&
    (process.env.SMTP_USER || '').trim() &&
    (process.env.SMTP_PASS || '').trim()
  );

function resetEmailContent({ name, resetUrl }) {
  const subject = 'Reset your Movie Discovery password';
  const text = [
    `Hi ${name || 'there'},`,
    '',
    'We received a request to reset the password for your Movie Discovery account.',
    'Open this link to choose a new password (valid for 1 hour, single use):',
    '',
    resetUrl,
    '',
    "If you didn't request this, you can ignore this email — your password stays unchanged.",
    '',
    '— Movie Discovery',
  ].join('\n');
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1a1a1a">
      <h1 style="font-size:22px;margin:0 0 12px">Reset your password</h1>
      <p>Hi ${escapeHtml(name || 'there')},</p>
      <p>We received a request to reset the password for your
      <strong>Movie Discovery</strong> account.</p>
      <p style="margin:24px 0">
        <a href="${escapeHtml(resetUrl)}"
           style="background:#f5b301;color:#000;text-decoration:none;font-weight:700;
                  padding:12px 20px;border-radius:999px;display:inline-block">
          Choose a new password
        </a>
      </p>
      <p style="font-size:14px;color:#555">This link is valid for 1 hour and can be used once.
      If the button doesn't work, copy this address into your browser:<br>
      <a href="${escapeHtml(resetUrl)}">${escapeHtml(resetUrl)}</a></p>
      <p style="font-size:14px;color:#555">If you didn't request this, ignore this email —
      your password stays unchanged.</p>
    </div>`;
  return { subject, text, html };
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function sendViaResend({ to, subject, text, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: (process.env.EMAIL_FROM || '').trim() || 'Movie Discovery <onboarding@resend.dev>',
      to: [to],
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}`);
}

async function sendViaSmtp({ to, subject, text, html }) {
  const nodemailer = (await import('nodemailer')).default;
  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure: (process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' || port === 465,
    auth: { user: process.env.SMTP_USER.trim(), pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: (process.env.EMAIL_FROM || '').trim() || process.env.SMTP_USER.trim(),
    to,
    subject,
    text,
    html,
  });
}

/**
 * Send the password-reset email. Returns true when handed to a provider,
 * false when no provider is configured or sending failed. Never throws
 * and never logs the token/link.
 */
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const content = resetEmailContent({ name, resetUrl });
  try {
    if ((process.env.RESEND_API_KEY || '').trim()) {
      await sendViaResend({ to, ...content });
      return true;
    }
    if (emailConfigured()) {
      await sendViaSmtp({ to, ...content });
      return true;
    }
    console.warn('[email] No email provider configured (RESEND_API_KEY or SMTP_*); password reset email not sent.');
    return false;
  } catch (err) {
    console.warn(`[email] Password reset email failed to send: ${err.message}`);
    return false;
  }
}
