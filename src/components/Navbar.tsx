import Link from "next/link";
import { ArrowUpRight, Menu, Scan } from "lucide-react";

const links = [
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
  { href: "/privacy", label: "Privacy" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-(--line) bg-(--bg)/85 backdrop-blur-md">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-(--violet) focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <nav aria-label="Main" className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="font-semibold text-base sm:text-lg tracking-tight flex items-center gap-2">
          <span className="size-8 rounded-[9px] bg-(--violet) text-white grid place-items-center" aria-hidden="true">
            <Scan size={21} strokeWidth={2.5} />
          </span>
          ScreenToClean
        </Link>
        <ul className="hidden md:flex gap-7 text-sm font-medium text-(--secondary)">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link className="hover:text-(--fg)" href={href}>{label}</Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Link href="/editor" className="bg-(--fg) hover:opacity-85 text-(--bg) text-sm font-medium px-3.5 py-2 rounded-lg flex items-center gap-1.5">
            Get started <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <details className="relative md:hidden group">
            <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer grid place-items-center size-9 rounded-lg border border-(--line-strong)">
              <Menu size={18} aria-hidden="true" />
              <span className="sr-only">Menu</span>
            </summary>
            <ul className="absolute right-0 mt-2 w-52 rounded-xl border border-(--line-strong) bg-(--surface) p-2 shadow-xl text-sm font-medium">
              {links.map(({ href, label }) => (
                <li key={href}>
                  <Link className="block rounded-md px-3 py-2.5 hover:bg-(--surface-2)" href={href}>{label}</Link>
                </li>
              ))}
              <li>
                <Link className="block rounded-md px-3 py-2.5 hover:bg-(--surface-2)" href="/terms">Terms</Link>
              </li>
            </ul>
          </details>
        </div>
      </nav>
    </header>
  );
}
