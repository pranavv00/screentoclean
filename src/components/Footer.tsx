import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function Footer() {
  return (
    <footer className="py-10 border-t border-[#e5e0d8]">
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-[#1a1a1a] flex items-center justify-center">
            <Sparkles className="w-3 h-3 text-white" />
          </div>
          <span className="font-semibold text-sm text-[#1a1a1a]">ScreenToClean</span>
        </div>

        <div className="flex gap-6 text-sm text-[#1a1a1a]/40">
          <a href="https://github.com/pranavv00/screentoclean" target="_blank" rel="noopener noreferrer" className="hover:text-[#1a1a1a] transition-colors">GitHub</a>
          <Link href="/terms" className="hover:text-[#1a1a1a] transition-colors">Terms</Link>
          <Link href="/privacy" className="hover:text-[#1a1a1a] transition-colors">Privacy</Link>
        </div>
      </div>
    </footer>
  );
}

