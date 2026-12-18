import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found | ScreenToClean",
};

export default function NotFound() {
  return (
    <main className="landing flex-1 grid place-items-center px-6 py-24 text-center">
      <div className="max-w-md">
        <p className="text-sm font-semibold text-(--accent-text)">404</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-.045em]">This page went out of frame.</h1>
        <p className="mt-4 text-(--secondary) leading-relaxed">
          The link may be broken or the page may have moved. Head home, or jump straight into the editor.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3 text-[15px] font-medium">
          <Link href="/" className="inline-flex justify-center items-center px-5 py-3 rounded-lg border border-(--line-strong) bg-(--surface) hover:bg-(--surface-2)">
            Back to home
          </Link>
          <Link href="/editor" className="inline-flex justify-center items-center gap-2 px-5 py-3 rounded-lg bg-(--violet) hover:bg-(--violet-hover) text-white">
            Open the editor <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </main>
  );
}
