import Header from "@/components/landing/header"
import Hero from "@/components/landing/hero"
import HowItWorks from "@/components/landing/HowItWorks"
import Features from "@/components/landing/Features"
import TimeSaving from "@/components/landing/TimeSaving"
import Pricing from "@/components/landing/Pricing"
import FAQ from "@/components/landing/faq"
import CTA from "@/components/landing/CTA"
import Footer from "@/components/landing/footer"
import { CookieConsent } from "@/components/cookies/onboarding"
import { queryOne } from "@/lib/db"

async function getCreatorCount(): Promise<number> {
  try {
    const row = await queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM users")
    return parseInt(row?.count ?? "0", 10)
  } catch {
    return 0
  }
}

export default async function Home() {
  const creatorCount = await getCreatorCount()
  return (
    <main className="bg-[#0a0a0f] min-h-screen">
      <Header />
      <Hero creatorCount={creatorCount} />
      <HowItWorks />
      <Features />
      <TimeSaving />
      <Pricing />
      <FAQ />
      <CTA creatorCount={creatorCount} />
      <Footer />
      <CookieConsent />
    </main>
  )
}
