const nodemailer = require("nodemailer");

const emailEnabled = process.env.EMAIL_ENABLED === "true";
const hasCredentials = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

const transporter = hasCredentials
  ? nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    })
  : null;

async function sendEmail({ to, subject, html }) {
  if (!emailEnabled || !transporter || !to) {
    return { sent: false, reason: "Email disabled or credentials missing" };
  }

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject,
    html
  });

  return { sent: true };
}

module.exports = { sendEmail, emailEnabled };
