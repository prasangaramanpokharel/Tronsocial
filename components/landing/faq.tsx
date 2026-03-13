"use client"

import { useState } from "react"
import { Plus, Minus } from "lucide-react"

const faqs = [
  {
    q: "Is there a free plan available?",
    a: "Yes! Our Free plan lets you connect 1 account and publish up to 5 posts per month with no credit card required.",
  },
  {
    q: "Which social media platforms do you support?",
    a: "We currently support Instagram, TikTok, YouTube, and Facebook. Twitter/X and LinkedIn support are coming soon.",
  },
  {
    q: "Does native scheduling work on all platforms?",
    a: "Instagram and YouTube support true native scheduling where the platform itself publishes at the set time. For TikTok and Facebook, our own cron system handles publishing at the scheduled time.",
  },
  {
    q: "Can I manage multiple clients or brands?",
    a: "Absolutely. Our Team plan supports unlimited connected accounts, making it perfect for agencies managing multiple clients from a single dashboard.",
  },
  {
    q: "Is my social media account data secure?",
    a: "We use enterprise-grade OAuth 2.0 for all platform connections. We never store your passwords and all tokens are encrypted at rest.",
  },
  {
    q: "Can I cancel my subscription at any time?",
    a: "Yes, you can cancel anytime from your account settings. There are no long-term contracts or cancellation fees.",
  },
]

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section id="faq" className="bg-[#dce8f5] py-24 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-widest text-blue-500 font-semibold mb-3">
            FAQ
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 leading-tight">
            Frequently Asked
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-sky-500">
              Questions.
            </span>
          </h2>
        </div>

        <div className="flex flex-col divide-y divide-blue-200/50">
          {faqs.map((item, i) => (
            <div key={i} className="py-5">
              <button
                className="w-full flex items-center justify-between gap-4 text-left group"
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span className="text-sm font-semibold text-gray-800 group-hover:text-gray-900 transition-colors">
                  {item.q}
                </span>
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center">
                  {open === i ? (
                    <Minus size={12} className="text-blue-500" />
                  ) : (
                    <Plus size={12} className="text-blue-500" />
                  )}
                </span>
              </button>
              {open === i && (
                <p className="mt-3 text-sm text-gray-500 leading-relaxed">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
