import nodemailer from "nodemailer"

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT) || 465,
  secure: process.env.MAIL_ENCRYPTION === "ssl",
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
})

export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  await transporter.sendMail({
    from: `"SMMAssistant" <${process.env.MAIL_FROM}>`,
    to,
    subject: "Welcome to SMMAssistant",
    html: `<h1>Welcome, ${name}!</h1><p>Your account has been created. Start connecting your social accounts and scheduling posts.</p>`,
  })
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  await transporter.sendMail({
    from: `"SMMAssistant" <${process.env.MAIL_FROM}>`,
    to,
    subject: "Reset your password",
    html: `<p>Click <a href="${resetUrl}">here</a> to reset your password. This link expires in 1 hour.</p>`,
  })
}

export default transporter
