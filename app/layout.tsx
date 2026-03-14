import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/layout/Providers";
import { CookieConsent } from "@/components/cookies/onboarding";
import { Analytics } from "@vercel/analytics/react";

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
      <body className="font-sans">
        <Providers>
          {children}
          <CookieConsent />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
