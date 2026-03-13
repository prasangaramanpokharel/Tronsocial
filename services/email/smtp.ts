import nodemailer, { Transporter, SendMailOptions } from "nodemailer"
import fs from "fs"
import path from "path"

function createTransport(): Transporter {
  return nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT) || 465,
    secure: (process.env.MAIL_ENCRYPTION ?? "ssl") === "ssl",
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  })
}

const transporter = createTransport()

const TEMPLATES_DIR = path.join(process.cwd(), "public", "email", "templates")

function loadTemplate(name: string, vars: Record<string, string>): string {
  const file = path.join(TEMPLATES_DIR, `${name}.html`)
  let html = fs.readFileSync(file, "utf-8")
  for (const [key, value] of Object.entries(vars)) {
    html = html.replaceAll(`{{${key}}}`, value)
  }
  return html
}

async function send(options: SendMailOptions): Promise<void> {
  await transporter.sendMail({
    from: `"SMMAssistant" <${process.env.MAIL_FROM}>`,
    ...options,
  })
}

export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  await send({
    to,
    subject: "Welcome to SMMAssistant",
    html: loadTemplate("signup", { name, email: to }),
  })
}

export async function sendLoginNotificationEmail(to: string, name: string): Promise<void> {
  await send({
    to,
    subject: "New sign-in to your SMMAssistant account",
    html: loadTemplate("login", {
      name,
      time: new Date().toUTCString(),
    }),
  })
}

export async function sendSubscriptionEmail(
  to: string,
  name: string,
  plan: string
): Promise<void> {
  await send({
    to,
    subject: `Your SMMAssistant ${plan} plan is active`,
    html: loadTemplate("subscription", { name, plan }),
  })
}

export async function sendSubscriptionExpiredEmail(
  to: string,
  name: string,
  plan: string
): Promise<void> {
  await send({
    to,
    subject: "Your SMMAssistant subscription has expired",
    html: loadTemplate("expired", { name, plan }),
  })
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  await send({
    to,
    subject: "Reset your SMMAssistant password",
    html: loadTemplate("reset", { resetUrl }),
  })
}

export { transporter }
