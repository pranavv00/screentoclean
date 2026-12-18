import Link from "next/link";
import { faqs, steps } from "./content";
import { useCases } from "./useCases";

export const wrap = "max-w-[88rem] mx-auto px-4 sm:px-8";
export const heading = "text-3xl sm:text-4xl font-semibold tracking-[-.035em]";

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className={wrap + " pt-24 md:pt-32"}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <h2 id="how-title" className={heading}>How it works</h2>
        <ol className="divide-y divide-(--line) border-y border-(--line)">
          {steps.map(({ title, body }, index) => (
            <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-2 py-5">
              <span className="font-mono text-sm text-(--secondary) pt-1" aria-hidden="true">0{index + 1}</span>
              <div>
                <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                <p className="mt-1 text-(--secondary)">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function UseCases() {
  return (
    <section aria-labelledby="use-cases-title" className={wrap + " pt-24 md:pt-32"}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <h2 id="use-cases-title" className={heading}>Guides by job</h2>
        <ul className="divide-y divide-(--line) border-y border-(--line)">
          {useCases.map(({ slug, name, h1 }) => (
            <li key={slug}>
              <Link href={"/" + slug} className="group grid sm:grid-cols-[16rem_1fr] gap-1 sm:gap-4 py-3">
                <span className="font-medium group-hover:underline underline-offset-4">{name}</span>
                <span className="text-(--secondary)">{h1}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Privacy() {
  return (
    <section id="privacy" aria-labelledby="privacy-title" className={wrap + " pt-24 md:pt-32"}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 id="privacy-title" className={heading}>Your files stay on your machine</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-(--secondary)">
            No accounts, no media uploads, no analytics or ad trackers.{" "}
            <Link href="/privacy" className="text-(--accent-text) underline underline-offset-4">Privacy policy</Link>
          </p>
        </div>
        <dl className="divide-y divide-(--line) border-y border-(--line) text-[15px]">
          {[
            ["Processing", "Rendering, OCR, recording and export run in your browser tab."],
            ["Saved projects", "Only when you choose Save. Kept in this browser's IndexedDB, with autosave."],
            ["Recordings", "Completed recordings are kept in IndexedDB on this device."],
            ["Backups", "Project files you download. They go wherever you save them."],
            ["Deleting", "Remove projects in Local projects, or clear site data in your browser."],
          ].map(([term, detail]) => (
            <div key={term} className="grid sm:grid-cols-[12rem_1fr] gap-1 sm:gap-4 py-3">
              <dt className="font-medium">{term}</dt>
              <dd className="text-(--secondary)">{detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={wrap + " pt-24 md:pt-32"}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <h2 id="faq-title" className={heading}>Questions</h2>
        <div className="divide-y divide-(--line) border-y border-(--line)">
          {faqs.map(({ question, answer }) => (
            <details key={question} className="group">
              <summary className="flex cursor-pointer items-baseline justify-between gap-4 py-4 font-medium list-none [&::-webkit-details-marker]:hidden">
                <span>{question}</span>
                <span className="font-mono text-(--secondary) group-open:hidden" aria-hidden="true">+</span>
                <span className="font-mono text-(--secondary) hidden group-open:inline" aria-hidden="true">−</span>
              </summary>
              <p className="pb-5 pr-8 max-w-2xl leading-relaxed text-(--secondary)">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className={wrap + " py-24 md:py-32"}>
      <div className="border-t border-(--line) pt-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
        <h2 id="cta-title" className="text-4xl sm:text-5xl font-semibold tracking-[-.045em] max-w-2xl leading-[1.05]">
          Paste your next screenshot here instead.
        </h2>
        <div className="flex items-center gap-4">
          <Link href="/editor" className="inline-flex items-center rounded-lg bg-(--violet) px-5 py-3 text-[15px] font-medium text-white hover:bg-(--violet-hover)">
            Open the editor
          </Link>
          <span className="text-sm text-(--secondary)">
            <kbd className="font-mono text-[13px] rounded border border-(--line-strong) px-1.5 py-0.5 text-(--fg)">⌘K</kbd> for every command
          </span>
        </div>
      </div>
    </section>
  );
}
