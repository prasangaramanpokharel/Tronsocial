import Header from "@/components/landing/header"
import Hero from "@/components/landing/hero"
import HowItWorks from "@/components/landing/HowItWorks"
import Features from "@/components/landing/Features"
import TimeSaving from "@/components/landing/TimeSaving"
import Pricing from "@/components/landing/Pricing"
import FAQ from "@/components/landing/faq"
import CTA from "@/components/landing/CTA"
import Footer from "@/components/landing/footer"

export default function Home() {
  return (
    <main className="bg-[#0a0a0f] min-h-screen">
      <Header />
      <Hero />
      <HowItWorks />
      <Features />
      <TimeSaving />
      <Pricing />
      <FAQ />
      <CTA />
      <Footer />
    </main>
  )
}
