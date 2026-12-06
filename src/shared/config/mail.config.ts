import nodemailer from "nodemailer";

const smtpHost = process.env.SMTP_HOST?.trim();
const smtpPort = Number(process.env.SMTP_PORT);
const smtpSecureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
const smtpUser = process.env.SMTP_USER?.trim();
const smtpPass = process.env.SMTP_PASS;
export const SMTP_FROM = process.env.SMTP_FROM?.trim();

const invalidSettings: string[] = [];
if (!smtpHost || /\s/u.test(smtpHost)) invalidSettings.push("SMTP_HOST");
if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
  invalidSettings.push("SMTP_PORT");
}
if (smtpSecureValue !== "true" && smtpSecureValue !== "false") {
  invalidSettings.push("SMTP_SECURE");
}
if (!smtpUser) invalidSettings.push("SMTP_USER");
if (!smtpPass) invalidSettings.push("SMTP_PASS");

const fromAddress = SMTP_FROM?.match(/<([^<>]+)>/)?.[1] ?? SMTP_FROM;
if (
  !fromAddress ||
  /\s/u.test(fromAddress) ||
  !/^[^@]+@[^@]+\.[^@]+$/u.test(fromAddress)
) {
  invalidSettings.push("SMTP_FROM");
}

if (invalidSettings.length > 0) {
  throw new Error(`Invalid email configuration: ${invalidSettings.join(", ")}`);
}

export const mailTransporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: smtpSecureValue === "true",
  auth: {
    user: smtpUser,
    pass: smtpPass,
  },
});
