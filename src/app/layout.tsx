import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ScreenToClean | The Presentation Enhancer",
  description: "Make ugly screenshots look cinematic and professional in under 5 seconds.",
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
        <Analytics />
      </body>
    </html>
  );
}
