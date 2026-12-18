import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  alternates: { canonical: "/terms" },
  title: "Terms & Conditions",
  description: "Terms and conditions for using ScreenToClean, the free in-browser screenshot and screen recording editor.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#f5f1eb]">
      <div className="max-w-3xl mx-auto px-6 py-24">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[#1a1a1a]/70 hover:text-[#1a1a1a] transition-colors mb-10"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>

        <h1 className="text-4xl md:text-5xl font-bold tracking-[-0.03em] text-[#1a1a1a] mb-4">
          Terms &amp; Conditions
        </h1>
        <p className="text-sm text-[#1a1a1a]/70 mb-12">Last updated: December 14, 2026</p>

        <div className="space-y-8 text-[#1a1a1a]/70 text-[15px] leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">1. Acceptance of Terms</h2>
            <p>
              By accessing and using ScreenToClean (&ldquo;the Service&rdquo;), you accept and agree to be bound by these Terms &amp; Conditions. If you do not agree to these terms, please do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">2. Description of Service</h2>
            <p>
              ScreenToClean is a browser-based tool that allows users to enhance screenshots and screen recordings with backgrounds, frames, shadows, and other visual effects. All processing happens entirely on the client side — no files are uploaded to any server.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">3. User Content</h2>
            <p>
              You retain all ownership and rights to any content you upload or create using the Service. Recordings and saved projects can remain in this browser until you remove them. All media processing occurs locally in your web browser.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">4. Acceptable Use</h2>
            <p>You agree not to use the Service to:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Violate any applicable laws or regulations</li>
              <li>Infringe on the intellectual property rights of others</li>
              <li>Create or distribute harmful, misleading, or deceptive content</li>
              <li>Attempt to reverse-engineer, decompile, or tamper with the Service</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">5. Intellectual Property</h2>
            <p>
              For questions about reuse of the source code, design, or branding, contact the maintainers through the{" "}
              <a
                href="https://github.com/pranavv00/screentoclean"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[#1a1a1a] transition-colors"
              >
                GitHub repository
              </a>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">6. Disclaimer of Warranties</h2>
            <p>
              The Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind, either express or implied. We do not guarantee that the Service will be uninterrupted, error-free, or free of harmful components.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">7. Limitation of Liability</h2>
            <p>
              To the fullest extent permitted by law, ScreenToClean and its contributors shall not be liable for any indirect, incidental, special, or consequential damages arising out of or in connection with your use of the Service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">8. Changes to Terms</h2>
            <p>
              We reserve the right to modify these terms at any time. Changes will be posted on this page with an updated revision date. Continued use of the Service after changes constitutes acceptance of the new terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">9. Contact</h2>
            <p>
              For questions about these terms, please open an issue on our{" "}
              <a
                href="https://github.com/pranavv00/screentoclean"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[#1a1a1a] transition-colors"
              >
                GitHub repository
              </a>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
