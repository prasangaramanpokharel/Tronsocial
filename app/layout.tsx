import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { CookieConsent } from "@/components/cookies/onboarding";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SMMAssistant - Social Media Management Dashboard",
  description: "Unified platform to schedule, post, and analyze content across Facebook, Instagram, YouTube and TikTok",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          {children}
          <CookieConsent />
        </Providers>
      </body>
    </html>
  );
}
