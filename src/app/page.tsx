import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Features from "@/components/Features";
import Footer from "@/components/Footer";

export const metadata = {
  title: "ScreenToClean | Screenshot editor and screen recorder",
  description: "Frame screenshots, style screen recordings and export product visuals in your browser. Free to use, with local media processing and no watermark.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="min-h-screen bg-[#fcfcfe] text-[#191923] [--violet:#6746e8] [--secondary:#575866]">
      <Navbar />
      <main>
        <Hero />
        <Features />
      </main>
      <Footer />
    </div>
  );
}
