import { createTransport } from "nodemailer";

/**
 * One place that knows how to send mail.
 *
 * Both the sign-in link and the password-reset link go out the same way, and
 * a second copy of the transport setup would be a second place to get the
 * port or the TLS flag wrong.
 */

const env = (name: string): string | undefined => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
};

export interface MailSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
}

/** Null when no mailbox is configured, which is a working state, not a fault. */
export const mailSettings = (): MailSettings | null => {
  const user = env("AUTH_EMAIL_USER");
  const password = env("AUTH_EMAIL_PASSWORD");
  if (!user || !password) return null;

  const port = Number(env("AUTH_EMAIL_PORT") ?? 465);
  return {
    host: env("AUTH_EMAIL_HOST") ?? "smtp.gmail.com",
    port,
    // 465 is TLS from the first byte; 587 starts plain and upgrades.
    secure: port === 465,
    user,
    password,
    from: env("AUTH_EMAIL_FROM") ?? user,
  };
};

export const mailConfigured = (): boolean => mailSettings() !== null;

export const sendMail = async (message: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> => {
  const settings = mailSettings();
  if (settings === null) throw new Error("No mail server is configured.");

  const transport = createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.user, pass: settings.password },
  });

  const result = await transport.sendMail({
    from: settings.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  // SMTP can accept the message and still refuse the recipient.
  if (result.rejected.length > 0) {
    throw new Error(`The mail server rejected ${result.rejected.join(", ")}.`);
  }
};
