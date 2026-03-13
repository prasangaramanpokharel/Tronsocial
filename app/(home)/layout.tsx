import Header from "@/components/landing/header"
import Footer from "@/components/landing/footer"

export default function HomeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Header />
      <main className="bg-[#dce8f5] min-h-screen">{children}</main>
      <Footer />
    </>
  )
}
