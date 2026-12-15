import type { Metadata, Viewport } from "next";

import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TokenTrim by Meterline — Free LLM Cost Optimizer",
    template: "%s | TokenTrim",
  },
  description:
    "TokenTrim is a free, deterministic LLM cost optimizer. See how model fit, prompt caching, batch pricing, smart routing, and Meterline committed capacity can trim your monthly AI bill.",
  applicationName: "TokenTrim",
  authors: [{ name: "Meterline" }],
  creator: "Meterline",
  openGraph: {
    type: "website",
    siteName: "TokenTrim by Meterline",
    title: "TokenTrim by Meterline — Free LLM Cost Optimizer",
    description:
      "Describe your LLM workload. Review what the AI inferred. See a deterministic, lever-by-lever savings plan with no double counting.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim by Meterline — Free LLM Cost Optimizer",
    description:
      "Find the cheapest safe path for every LLM workload. Five levers. Plain math. No login.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d2a22",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
