export interface IEmailVerificationTemplate {
  subject: string;
  html: string;
  text: string;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const createEmailVerificationTemplate = (
  token: string,
): IEmailVerificationTemplate => {
  const verificationUrl = new URL("/verify-email", process.env.FRONTEND_URL);
  verificationUrl.searchParams.set("token", token);

  const link = verificationUrl.toString();
  const escapedLink = escapeHtml(link);

  return {
    subject: "Verify your email address",
    text: `Hello,\n\nPlease verify your email address by opening this link:\n${link}\n\nThis link expires after 30 minutes. If you did not request this, you can ignore this email.`,
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Verify your email address</title>
  </head>
  <body style="margin:0;background-color:#f4f6f8;color:#1f2937;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;background-color:#f4f6f8;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;padding:36px;">
            <tr>
              <td>
                <h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#111827;">Verify your email address</h1>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">Please confirm this email address by selecting the button below.</p>
                <p style="margin:0 0 24px;">
                  <a href="${escapedLink}" style="display:inline-block;padding:12px 20px;border-radius:6px;background-color:#2563eb;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;">Verify email</a>
                </p>
                <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#4b5563;">This link expires after 30 minutes.</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#6b7280;">If you did not request this email, you can ignore it.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
};
