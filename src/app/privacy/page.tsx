import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy | ScreenToClean",
  description: "Privacy policy for ScreenToClean.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#f5f1eb]">
      <div className="max-w-3xl mx-auto px-6 py-24">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[#1a1a1a]/40 hover:text-[#1a1a1a] transition-colors mb-10"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>

        <h1 className="text-4xl md:text-5xl font-bold tracking-[-0.03em] text-[#1a1a1a] mb-4">
          Privacy Policy
        </h1>
        <p className="text-sm text-[#1a1a1a]/35 mb-12">Last updated: May 26, 2026</p>

        <div className="space-y-8 text-[#1a1a1a]/70 text-[15px] leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Overview</h2>
            <p>
              ScreenToClean is designed with privacy as a core principle. The Service processes all media entirely within your web browser — no files, images, or videos are ever uploaded to any external server.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Data We Collect</h2>
            <p className="font-semibold text-[#1a1a1a] mb-1">Short answer: None.</p>
            <p>
              ScreenToClean does not collect, store, or transmit any personal data, usage data, or uploaded content. There are no analytics trackers, no cookies, and no server-side data processing.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Local Storage</h2>
            <p>
              The Service may use your browser&apos;s local storage (IndexedDB) to temporarily store screen recordings for in-session use. This data remains entirely on your device and is never transmitted externally. You can clear this data at any time through your browser settings.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Third-Party Services</h2>
            <p>
              ScreenToClean does not integrate with any third-party analytics, advertising, or tracking services. The only external resources loaded are Google Fonts for typography.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Media Processing</h2>
            <p>All media processing — including:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Screenshot styling (backgrounds, shadows, frames)</li>
              <li>Video export and encoding</li>
              <li>Auto-zoom motion analysis</li>
              <li>Screen recording</li>
            </ul>
            <p className="mt-2">
              — happens entirely in your browser using client-side JavaScript, HTML Canvas, and Web APIs. Your files never leave your device.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Open Source</h2>
            <p>
              ScreenToClean is open source. You can inspect the complete source code to verify our privacy practices at our{" "}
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
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. Any changes will be posted on this page with an updated revision date.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Contact</h2>
            <p>
              For questions about this policy, please open an issue on our{" "}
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
