const nodemailer = require("nodemailer");
const logger = require("./logger.util");

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transporter;
};

exports.isConfigured = () => !!process.env.SMTP_HOST;

exports.sendMail = async ({ to, subject, text }) => {
  if (!process.env.SMTP_HOST) {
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
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
  return { sent: true };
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
