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
import { WhatsAppSupport } from "@/components/support/sticky"
import { query, queryOne } from "@/lib/db"

export interface CreatorAvatar {
  name: string
  avatarUrl: string | null
}

async function getCreatorData(): Promise<{ count: number; avatars: CreatorAvatar[] }> {
  try {
    const [countRow, rows] = await Promise.all([
      queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM users"),
      query<{ name: string; avatar_url: string | null }>(
        "SELECT name, avatar_url FROM users ORDER BY created_at ASC LIMIT 4"
      ),
    ])
    return {
      count: parseInt(countRow?.count ?? "0", 10),
      avatars: rows.map((r) => ({ name: r.name, avatarUrl: r.avatar_url ?? null })),
    }
  } catch {
    return { count: 0, avatars: [] }
  }
}

export default async function Home() {
  const { count, avatars } = await getCreatorData()
  return (
    <main className="bg-[#0a0a0f] min-h-screen">
      <Header />
      <Hero creatorCount={count} creatorAvatars={avatars} />
      <HowItWorks />
      <Features />
      <TimeSaving />
      <Pricing />
      <FAQ />
      <CTA creatorCount={count} />
      <Footer />
      <CookieConsent />
      <WhatsAppSupport />
    </main>
  )
}
