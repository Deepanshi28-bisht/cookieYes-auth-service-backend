const nodemailer = require('nodemailer');
const env = require('../config/env');

const transporter = nodemailer.createTransport({
  host: env.smtp.host,
  port: env.smtp.port,
  secure: env.smtp.port === 465,
  auth: {
    user: env.smtp.user,
    pass: env.smtp.pass,
  },
});

async function sendPasswordResetEmail(to, resetUrl) {
  const mailOptions = {
    from: env.smtp.from,
    to,
    subject: 'Reset your CookieYes password',
    html: `
      <p>Hi,</p>
      <p>We received a request to reset your CookieYes account password. Click the link below to set a new one:</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>This link expires in ${env.resetTokenExpiresMin} minutes. If you didn't request this, you can safely ignore this email.</p>
      <p>— CookieYes</p>
    `,
  };

  if (env.nodeEnv !== 'production') {
    // In dev the link is printed, so the flow can be tested without email.
    console.log(`[dev] Password reset link for ${to}: ${resetUrl}`);
    // No SMTP configured yet: the printed link is all there is.
    if (!env.smtp.host) return;
  }

  // Throws if the mail server refuses; the caller logs it (see forgotPassword).
  await transporter.sendMail(mailOptions);
}

module.exports = { sendPasswordResetEmail };
