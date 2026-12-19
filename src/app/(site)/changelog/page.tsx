import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { wrap } from "@/components/landing/Sections";

export const metadata = {
  title: "Changelog",
  description: "What changed in ScreenToClean, by date: markup tools, code to image, social sizes, device mockups, backups and fixes, taken from the project's commit history.",
  alternates: { canonical: "/changelog" },
};

// Written from `git log` of this repository. Dates are commit dates.
const releases: { date: string; groups: { label: string; items: string[] }[] }[] = [
  {
    date: "2026-12-19",
    groups: [
      {
        label: "Added",
        items: [
          "Blur, pixelate, spotlight, magnifier, emoji and callout tools in the annotation editor.",
          "Code or text to image, with six themes and eight languages.",
          "Social size presets: X, LinkedIn, Instagram, YouTube, Open Graph, Product Hunt, Dribbble.",
          "Custom gradient builder, Shuffle style, more gradients and saved presets.",
          "Image backgrounds with blur.",
          "Backgrounds suggested from the screenshot's own colours.",
          "Card scale, rotation and offset for the screenshot inside the canvas.",
          "Watermark, inset border, shadow colour and offset, light browser frames with a title.",
          "Portable project backups, project rename, storage info and a keyboard shortcuts dialog (?).",
          "The landing page, with Open Graph image, icons and web app manifest.",
        ],
      },
      {
        label: "Fixed",
        items: [
          "Blur, pixelate and the magnifier can no longer expose pixels under a Redact mask.",
          "Blur and pixelate average every pixel in the region.",
          "Code lines longer than 160 characters are cut off with an ellipsis, and the editor says so.",
          "The magnifier is hit-tested as the circle it draws.",
          "Spotlight outlines use the chosen colour and size; step numbers stay unique.",
          "Malformed or undecodable backups are refused without partial imports.",
          "Device mockups are saved in presets, and iPhone and iPad sizes share one aspect fit.",
          "Exports match the preview for frame titles and mockup shadows; padding is capped against the canvas.",
        ],
      },
    ],
  },
  {
    date: "2026-12-14",
    groups: [
      {
        label: "Added",
        items: [
          "Local OCR scan for sensitive text, with review before masks are applied.",
          "Local projects with autosave in this browser.",
          "Selecting, moving and resizing annotation layers.",
          "Image adjustments: rotate, flip, brightness, contrast, saturation, opacity.",
          "Custom canvas sizes for export.",
        ],
      },
    ],
  },
  {
    date: "2026-05-26",
    groups: [{ label: "Started", items: ["First commit of the repository."] }],
  },
];

export default function ChangelogPage() {
  return (
    <div className="landing min-h-screen">
      <Navbar />
      <main id="main" tabIndex={-1} className="outline-none">
        <div className={wrap + " pt-16 md:pt-24 pb-24 md:pb-32"}>
          <h1 className="text-4xl sm:text-6xl font-semibold tracking-[-.045em] leading-[1.02]">Changelog</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-(--secondary)">
            What shipped, newest first. Taken from the{" "}
            <a href="https://github.com/pranavv00/screentoclean/commits" className="text-(--accent-text) underline underline-offset-4">commit history</a>.
            Try any of it in the <Link href="/editor" className="text-(--accent-text) underline underline-offset-4">editor</Link>.
          </p>
          <ol className="mt-14 border-t border-(--line)">
            {releases.map(({ date, groups }) => (
              <li key={date} className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] border-b border-(--line) py-10">
                <h2 className="font-mono text-sm text-(--secondary)">
                  <time dateTime={date}>{date}</time>
                </h2>
                <div className="space-y-8">
                  {groups.map(({ label, items }) => (
                    <section key={label} aria-label={label + " on " + date}>
                      <h3 className="text-lg font-semibold tracking-tight">{label}</h3>
                      <ul className="mt-3 space-y-2 text-(--secondary) leading-relaxed">
                        {items.map((entry) => (
                          <li key={entry}>{entry}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </main>
      <Footer />
    </div>
  );
}
