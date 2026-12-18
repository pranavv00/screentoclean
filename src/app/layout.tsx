import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: SITE_NAME + ": free screenshot beautifier and screen recorder",
  description: SITE_DESCRIPTION,
  keywords: [
    "screenshot beautifier",
    "screenshot editor",
    "browser mockup",
    "device mockup",
    "screen recorder",
    "code to image",
    "social media image sizes",
    "redact screenshot",
    "annotate screenshot",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: SITE_NAME + ": make your screenshots look launch-ready",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME + ": make your screenshots look launch-ready",
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfe" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d12" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} antialiased h-full`}
    >
      <body className="min-h-full flex flex-col selection:bg-[#1a1a1a] selection:text-white">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
