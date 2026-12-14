import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://screentoclean.vercel.app"),
  title: "ScreenToClean | The visual toolkit for people who build",
  description: "Style screenshots and screen recordings with backgrounds, frames and device mockups directly in your browser.",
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
      </body>
    </html>
  );
}
