import Link from 'next/link';
import { Sparkles } from 'lucide-react';

export default function Navbar() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-[#f5f1eb]/80 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="font-semibold text-lg tracking-tight flex items-center gap-2.5 text-[#1a1a1a]">
          <div className="w-8 h-8 rounded-lg bg-[#1a1a1a] flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          ScreenToClean
        </Link>
        <Link
          href="/editor"
          className="text-sm font-medium text-[#1a1a1a]/60 hover:text-[#1a1a1a] transition-colors flex items-center gap-1"
        >
          Open editor <span aria-hidden="true">→</span>
        </Link>
      </div>
    </nav>
  );
}
