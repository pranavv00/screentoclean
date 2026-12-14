import Link from "next/link";
import { ArrowUpRight, Scan } from "lucide-react";

export default function Navbar() {
  return (
    <nav aria-label="Main" className="border-b border-black/8">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 h-17 flex items-center justify-between">
        <Link href="/" className="font-semibold text-base sm:text-lg tracking-tight flex items-center gap-2">
          <span className="size-8 rounded-[9px] bg-(--violet) text-white grid place-items-center">
            <Scan size={21} strokeWidth={2.5} />
          </span>
          ScreenToClean
        </Link>
        <div className="hidden md:flex gap-8 text-sm font-medium text-(--secondary)">
          <a className="hover:text-(--violet)" href="#demo">Demo</a>
          <a className="hover:text-(--violet)" href="#guide">Quick start</a>
          <a className="hover:text-(--violet)" href="#faq">FAQ</a>
          <Link className="hover:text-(--violet)" href="/privacy">Privacy</Link>
        </div>
        <Link href="/editor" className="bg-[#191923] hover:bg-[#383843] text-white text-sm font-medium px-3.5 py-2 rounded-lg flex items-center gap-2">
          Get started <ArrowUpRight size={16} />
        </Link>
      </div>
    </nav>
  );
}
