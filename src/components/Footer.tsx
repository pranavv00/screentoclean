import Link from "next/link";
import { useCases } from "@/components/landing/useCases";

const repo = "https://github.com/pranavv00/screentoclean";

const groups = [
  {
    label: "Product",
    links: [
      { href: "/editor", text: "Open editor" },
      { href: "/#features", text: "Features" },
      { href: "/#how-it-works", text: "How it works" },
      { href: "/#faq", text: "FAQ" },
      { href: "/changelog", text: "Changelog" },
    ],
  },
  {
    label: "Guides",
    links: useCases.map(({ slug, name }) => ({ href: "/" + slug, text: name })),
  },
  {
    label: "Legal",
    links: [
      { href: "/privacy", text: "Privacy" },
      { href: "/terms", text: "Terms" },
    ],
  },
  {
    label: "Project",
    links: [
      { href: repo, text: "GitHub" },
      { href: repo + "/issues", text: "Feedback" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-(--line) py-12">
      <div className="max-w-[88rem] mx-auto px-6 sm:px-8 grid gap-10 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1.4fr_1fr_1fr]">
        <div>
          <Link href="/" className="font-semibold tracking-tight">ScreenToClean</Link>
          <p className="mt-2 text-sm text-(--secondary) max-w-xs leading-relaxed">
            Free screenshot and screen recording editor. Runs in your browser, no account needed.
          </p>
        </div>
        {groups.map(({ label, links }) => (
          <nav key={label} aria-label={label} className="text-sm">
            <h2 className="font-semibold">{label}</h2>
            <ul className="mt-3 space-y-2 text-(--secondary)">
              {links.map(({ href, text }) => (
                <li key={href}>
                  {href.startsWith("/") ? (
                    <Link href={href} className="hover:text-(--fg) hover:underline">{text}</Link>
                  ) : (
                    <a href={href} className="hover:text-(--fg) hover:underline">{text}</a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
