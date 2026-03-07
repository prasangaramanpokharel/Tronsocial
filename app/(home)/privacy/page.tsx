import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Privacy Policy | Vibe Social",
  description: "Learn how Vibe Social collects, uses, and protects your personal information.",
}

const LAST_UPDATED = "March 7, 2026"

const sections = [
  {
    title: "1. Introduction",
    body: `Vibe Social ("we," "us," or "our") respects your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform and services. Please read this policy carefully. If you disagree with its terms, please stop using the Service.`,
  },
  {
    title: "2. Information We Collect",
    body: `We collect information you provide directly, such as: account registration data (name, email, password), billing details, social media account credentials authorized through OAuth, and content you create or schedule through our platform. We also automatically collect usage data, device information, IP addresses, browser type, and interaction logs when you use the Service.`,
  },
  {
    title: "3. How We Use Your Information",
    body: `We use the information we collect to: (a) provide, maintain, and improve the Service; (b) process transactions and send related information; (c) send administrative communications such as security alerts and support messages; (d) respond to comments and questions; (e) analyze usage patterns to improve user experience; (f) detect, investigate, and prevent fraudulent transactions and other illegal activities; (g) comply with legal obligations.`,
  },
  {
    title: "4. Social Media Platform Data",
    body: `When you connect a social media account, we receive access tokens and basic profile data from those platforms. We use this data only to perform actions you explicitly authorize (e.g., publishing a post, reading analytics). We do not store raw OAuth tokens in plaintext — they are encrypted at rest. We do not access your social media accounts beyond the permissions you grant.`,
  },
  {
    title: "5. Sharing of Information",
    body: `We do not sell, trade, or rent your personal information to third parties. We may share information with: (a) service providers who assist in operating the Service (e.g., cloud hosting, payment processors) under strict confidentiality agreements; (b) law enforcement or government authorities when required by law; (c) a successor entity in the event of a merger, acquisition, or sale of assets, with prior notice to you.`,
  },
  {
    title: "6. Cookies and Tracking",
    body: `We use cookies and similar tracking technologies to maintain user sessions, remember preferences, and analyze usage. Session cookies are essential for authentication and expire when you close your browser. Persistent cookies improve your experience and remain until you delete them. You can control cookie behavior through your browser settings, though disabling certain cookies may affect Service functionality.`,
  },
  {
    title: "7. Data Retention",
    body: `We retain your personal data for as long as your account is active or as needed to provide the Service. If you delete your account, we will delete or anonymize your personal data within 30 days, except where we are required to retain it for legal, audit, or fraud-prevention purposes.`,
  },
  {
    title: "8. Data Security",
    body: `We implement industry-standard technical and organizational measures to protect your data, including encryption in transit (TLS) and at rest, access controls, and regular security reviews. However, no method of transmission over the internet or electronic storage is 100% secure, and we cannot guarantee absolute security.`,
  },
  {
    title: "9. Your Rights",
    body: `Depending on your jurisdiction, you may have the right to: access the personal data we hold about you; request correction of inaccurate data; request deletion of your data; object to or restrict processing of your data; receive a portable copy of your data; withdraw consent at any time where processing is based on consent. To exercise any of these rights, contact us at privacy@vibesocial.app.`,
  },
  {
    title: "10. Children's Privacy",
    body: `The Service is not directed to individuals under the age of 16. We do not knowingly collect personal data from children under 16. If we become aware that a child under 16 has provided us with personal data, we will take steps to delete that information promptly.`,
  },
  {
    title: "11. International Data Transfers",
    body: `Your information may be transferred to and maintained on servers located outside your country or region. By using the Service, you consent to this transfer. We take steps to ensure that international transfers comply with applicable data protection laws.`,
  },
  {
    title: "12. Third-Party Links",
    body: `The Service may contain links to third-party websites. We are not responsible for the privacy practices or content of those sites. We encourage you to review the privacy policies of any third-party sites you visit.`,
  },
  {
    title: "13. Changes to This Policy",
    body: `We may update this Privacy Policy from time to time. We will notify you of material changes by updating the "Last Updated" date and, where appropriate, sending an email to the address associated with your account. Your continued use of the Service after changes are posted constitutes your acceptance of the updated policy.`,
  },
  {
    title: "14. Contact Us",
    body: `If you have questions or concerns about this Privacy Policy or our data practices, please contact our privacy team at privacy@vibesocial.app. We will respond to all requests within 30 days.`,
  },
]

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#dce8f5] text-gray-900">
      {/* Hero */}
      <div className="border-b border-blue-200/50 pt-32 pb-12 px-4 bg-white/50 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-500 mb-3">
            Legal
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
            Privacy Policy
          </h1>
          <p className="text-gray-400 text-sm">
            Last updated: {LAST_UPDATED}
          </p>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-3xl mx-auto px-4 py-14">
        {/* Intro */}
        <p className="text-gray-500 leading-relaxed mb-12 text-[15px]">
          At Vibe Social, your privacy is important to us. This policy describes
          what data we collect, why we collect it, and how we use it — written
          in plain language so you can make informed decisions about your
          information.
        </p>

        {/* Sections */}
        <div className="flex flex-col gap-10">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="text-lg font-semibold text-gray-900 mb-3">
                {s.title}
              </h2>
              <p className="text-gray-500 leading-relaxed text-[15px]">
                {s.body}
              </p>
            </section>
          ))}
        </div>

        {/* Footer note */}
        <div className="mt-16 pt-8 border-t border-blue-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-gray-400">
            &copy; {new Date().getFullYear()} Vibe Social. All rights reserved.
          </p>
          <div className="flex items-center gap-5">
            <Link
              href="/terms"
              className="text-xs text-blue-600 hover:text-blue-800 transition-colors"
            >
              Terms and Conditions
            </Link>
            <Link
              href="/"
              className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
