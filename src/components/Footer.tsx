import Link from "next/link";

const repo = "https://github.com/pranavv00/screentoclean";

export default function Footer() {
  return (
    <footer className="py-9 border-t border-black/10">
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-5">
        <Link href="/" className="font-semibold tracking-tight">ScreenToClean</Link>
        <nav aria-label="Resources" className="flex flex-wrap justify-center gap-5 text-sm text-(--secondary) [&_a:hover]:underline">
          <a href="#guide">Quick start</a>
          <a href={repo}>GitHub</a>
          <a href={repo + "/issues"}>Feedback</a>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}
