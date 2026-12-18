import Link from "next/link";
import { ArrowRight, Database, HardDrive, MonitorSmartphone, Plus, Trash2 } from "lucide-react";
import { faqs, steps, useCases } from "./content";

const heading = "text-3xl sm:text-[2.6rem] leading-tight tracking-[-.045em] font-semibold text-balance";
const eyebrow = "text-sm font-semibold text-(--accent-text)";

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-y border-(--line) bg-(--surface)">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-20 md:py-24">
        <p className={eyebrow}>How it works</p>
        <h2 id="how-title" className={heading + " mt-2"}>Three steps, no sign-up.</h2>
        <ol className="mt-12 grid gap-8 md:grid-cols-3">
          {steps.map(({ title, body }, index) => (
            <li key={title} className="border-t border-(--line-strong) pt-6">
              <span className="grid place-items-center size-9 rounded-full bg-(--violet) text-white text-sm font-semibold" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-(--secondary)">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function UseCases() {
  return (
    <section aria-labelledby="use-cases-title" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 md:py-24">
      <p className={eyebrow}>Use cases</p>
      <h2 id="use-cases-title" className={heading + " mt-2"}>Made for the visuals you ship every week.</h2>
      <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {useCases.map(({ title, body }) => (
          <li key={title} className="rounded-2xl border border-(--line) p-5">
            <h3 className="font-semibold tracking-tight">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-(--secondary)">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const privacyPoints = [
  {
    icon: MonitorSmartphone,
    title: "Processed on your device",
    body: "Images, recordings, OCR and exports run in your browser. Your media is not sent to a server.",
  },
  {
    icon: HardDrive,
    title: "Stored only when you choose",
    body: "Saved projects and completed recordings live in this browser's IndexedDB. Backup files go wherever you save them.",
  },
  {
    icon: Trash2,
    title: "Yours to delete",
    body: "Remove saved projects from Local projects, or clear the site data in your browser to remove everything.",
  },
];

export function Privacy() {
  return (
    <section id="privacy" aria-labelledby="privacy-title" className="max-w-6xl mx-auto px-4 sm:px-8">
      <div className="rounded-3xl bg-[#14121f] text-white p-8 sm:p-12 md:p-14">
        <p className="text-sm font-semibold text-[#b2a4ff]">Privacy</p>
        <h2 id="privacy-title" className={heading + " mt-2 max-w-2xl"}>Your screenshots never leave your browser.</h2>
        <p className="mt-4 max-w-2xl text-[#c9c7d6] leading-relaxed">
          ScreenToClean has no accounts and no media uploads. We do not use analytics or advertising trackers.
        </p>
        <ul className="mt-10 grid gap-8 md:grid-cols-3">
          {privacyPoints.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Icon size={22} className="text-[#b2a4ff]" aria-hidden="true" />
              <h3 className="mt-4 font-semibold tracking-tight">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#c9c7d6]">{body}</p>
            </li>
          ))}
        </ul>
        <Link href="/privacy" className="mt-10 inline-flex items-center gap-2 text-sm font-medium text-white underline underline-offset-4 hover:text-[#d6ceff]">
          <Database size={16} aria-hidden="true" /> Read the privacy policy
        </Link>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 md:py-28 grid gap-8 md:grid-cols-[1fr_2fr]">
      <div>
        <p className={eyebrow}>FAQ</p>
        <h2 id="faq-title" className={heading + " mt-2"}>Questions, answered.</h2>
      </div>
      <div className="divide-y divide-(--line) border-y border-(--line)">
        {faqs.map(({ question, answer }) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer items-center justify-between gap-4 py-5 font-semibold tracking-tight list-none [&::-webkit-details-marker]:hidden">
              {question}
              <Plus size={18} className="shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
            </summary>
            <p className="pb-6 pr-8 leading-relaxed text-(--secondary)">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="px-4 sm:px-8 pb-20 md:pb-28">
      <div className="max-w-6xl mx-auto rounded-3xl p-10 sm:p-16 text-center text-white" style={{ background: "linear-gradient(135deg, #302b63 0%, #6746e8 100%)" }}>
        <h2 id="cta-title" className={heading}>Show what you built.</h2>
        <p className="mt-4 text-white/85 text-lg">Free, no account, and nothing leaves your browser.</p>
        <Link href="/editor" className="mt-8 inline-flex items-center gap-2.5 bg-white text-[#191923] hover:bg-[#ecebff] font-medium px-5 py-3 rounded-lg shadow-sm">
          Open the editor <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
