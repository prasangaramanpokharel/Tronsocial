import Image from "next/image"
import Link from "next/link"

const footerLinks: Record<string, { label: string; href: string }[]> = {
  Product: [
    { label: "Features", href: "/#features" },
    { label: "Pricing", href: "/#pricing" },
    { label: "How It Works", href: "/#how-it-works" },
    { label: "FAQ", href: "/#faq" },
  ],
  Company: [
    { label: "About", href: "/#how-it-works" },
    { label: "Blog", href: "mailto:hello@smmassistant.io" },
    { label: "Careers", href: "mailto:careers@smmassistant.io" },
    { label: "Contact", href: "mailto:hello@smmassistant.io" },
  ],
  Platforms: [
    { label: "Instagram", href: "https://business.instagram.com" },
    { label: "TikTok", href: "https://www.tiktok.com/business" },
    { label: "YouTube", href: "https://studio.youtube.com" },
    { label: "Facebook", href: "https://business.facebook.com" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Cookie Policy", href: "/privacy" },
  ],
}

const socialLinks = [
  { label: "Twitter", href: "https://twitter.com/smmassistant" },
  { label: "Instagram", href: "https://instagram.com/smmassistant" },
  { label: "LinkedIn", href: "https://linkedin.com/company/smmassistant" },
]

export default function Footer() {
  return (
    <footer className="bg-[#dce8f5] border-t border-blue-200/50 py-16 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-10 mb-12">
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2.5 mb-4">
              <Image
                src="/images/logo/logo.png"
                alt="SMMAssistant"
                width={32}
                height={32}
                className="rounded-lg"
              />
              <span className="font-bold text-gray-900 text-base">SMMAssistant</span>
            </Link>
            <p className="text-sm text-gray-400 leading-relaxed max-w-xs">
              The all-in-one social media management platform for creators,
              marketers, and brands.
            </p>
            <div className="mt-5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-gray-400">All systems operational</span>
            </div>
          </div>

          {Object.entries(footerLinks).map(([section, links]) => (
            <div key={section}>
              <h4 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">
                {section}
              </h4>
              <ul className="flex flex-col gap-2.5">
                {links.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-blue-200/50 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-400">
            &copy; {new Date().getFullYear()} SMMAssistant. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            {socialLinks.map(({ label, href }) => (
              <Link
                key={label}
                href={href}
                className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
