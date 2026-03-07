// Re-export all mailers from the SMTP service layer.
// Import from "services/email/smtp" directly for new code.
export {
  sendWelcomeEmail,
  sendLoginNotificationEmail,
  sendSubscriptionEmail,
  sendSubscriptionExpiredEmail,
  sendPasswordResetEmail,
  transporter as default,
} from "@/services/email/smtp"
