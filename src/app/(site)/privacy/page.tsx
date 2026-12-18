import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy Policy",
  description: "How ScreenToClean handles your data: media is processed in your browser, saved projects stay in local browser storage, and there are no analytics or advertising trackers.",
};

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p className="text-sm text-[#1a1a1a]/70 mb-12">Last updated: December 14, 2026</p>

        <div className="space-y-8 text-[#1a1a1a]/70 text-[15px] leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Overview</h2>
            <p>
              Media processing runs in your browser. The editor does not send your files to our servers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Data We Collect</h2>
            <p>
              We do not use analytics or advertising trackers. The hosting provider receives standard request information such as your IP address when you visit the site.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Local Storage</h2>
            <p>
              When you choose Save project locally, the editor saves the unredacted screenshot and editable layers in IndexedDB and automatically saves later edits. You can delete saved copies in Local projects. The editor also saves completed screen recordings and associated cursor positions in IndexedDB on this device. They can remain after you close the tab. Your theme preference also stays in this browser. To remove local data, clear site data for ScreenToClean in your browser settings. Save any exports you need first.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Third-Party Services</h2>
            <p>
              The site serves its own fonts and interface assets. Clipboard and screen capture access depend on your browser permissions.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Media Processing</h2>
            <p>Your browser handles the following tasks locally.</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Screenshot styling (backgrounds, shadows, frames)</li>
              <li>Video export and encoding</li>
              <li>Auto-zoom motion analysis</li>
              <li>Screen recording</li>
            </ul>
            <p className="mt-2">
              Download your work before closing the tab. Unsaved screenshots are lost on reload. OCR runs in a local worker using English language files served by this site.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-2">Source code</h2>
            <p>
              You can inspect the implementation in our{" "}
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
