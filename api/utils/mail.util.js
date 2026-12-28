const nodemailer = require("nodemailer");
const logger = require("./logger.util");
const AppError = require("./appError.util");

const read = (...names) => {
  for (const name of names) {
    const value = String(process.env[name] || "").trim();
    if (value) {
      return value;
    }
  }
  return "";
};

const settings = () => {
  const user = read("SMTP_USER", "MAIL_USER");
  const host =
    read("SMTP_HOST", "MAIL_HOST") ||
    (/@gmail\.com$/i.test(user) ? "smtp.gmail.com" : "");
  const port = Number(read("SMTP_PORT", "MAIL_PORT")) || 587;
  return {
    host,
    port,
    user,
    pass: read("SMTP_PASS", "MAIL_PASS"),
    from: read("MAIL_FROM", "SMTP_FROM") || user,
    secure: port === 465,
  };
};

let transporter = null;
let transporterKey = "";

const getTransporter = () => {
  const current = settings();
  const key = [current.host, current.port, current.user, current.pass].join(
    "|",
  );
  if (!transporter || key !== transporterKey) {
    transporter = nodemailer.createTransport({
      host: current.host,
      port: current.port,
      secure: current.secure,
      requireTLS: !current.secure && current.port === 587,
      auth: current.user
        ? { user: current.user, pass: current.pass }
        : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
    transporterKey = key;
  }
  return transporter;
};

exports.settings = settings;
exports.isConfigured = () => !!settings().host;

exports.sendMail = async ({ to, subject, text }) => {
  const current = settings();
  if (!current.host) {
    if (process.env.ENV_STAGE === "production") {
      console.log(
        `[mail not configured] To: ${to} | ${subject} | the text is not printed in production (it holds a secret link)`,
      );
    } else {
      console.log(`[mail not configured] To: ${to} | ${subject}\n${text}`);
    }
    logger.info(`mail not sent (SMTP is not configured): ${subject} to ${to}`);
    return { sent: false };
  }
  await getTransporter().sendMail({
    from: current.from,
    to,
    subject,
    text,
  });
  return { sent: true };
};

exports.sendTest = async ({ to }) => {
  const current = settings();
  if (!current.host) {
    throw new AppError(
      "the mail server is not set up: put SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in the .env file (Gmail: smtp.gmail.com, 587, an app password)",
      400,
    );
  }
  const info = await getTransporter().sendMail({
    from: current.from,
    to,
    subject: "Test message from the store",
    text:
      "This is a test message from your store.\n\n" +
      "If you can read it, the mail settings work.\n" +
      "Server: " +
      current.host +
      ":" +
      current.port +
      "\n",
  });
  logger.info(`test mail sent to ${to}`);
  return {
    sent: true,
    to,
    host: current.host,
    port: current.port,
    id: info && info.messageId ? String(info.messageId) : "",
  };
};

exports.retryDelaysMs = [30 * 1000, 5 * 60 * 1000];
exports.sendMailWithRetry = (options) => {
  const attempt = async (n) => {
    try {
      await exports.sendMail(options);
    } catch (err) {
      logger.error(
        `mail failed (try ${n + 1} of ${exports.retryDelaysMs.length + 1}): ${err.message}`,
      );
      if (n < exports.retryDelaysMs.length) {
        setTimeout(() => attempt(n + 1), exports.retryDelaysMs[n]).unref();
      }
    }
  };
  return attempt(0);
};
