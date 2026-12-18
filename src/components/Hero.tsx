import Image from "next/image";
import Link from "next/link";
import { backgroundPresets } from "@/data/backgrounds";
import styles from "./Hero.module.css";

const styled = backgroundPresets.find(({ id }) => id === "s1") ?? backgroundPresets[0];

export default function Hero() {
  return (
    <section aria-labelledby="hero-title" className="max-w-[88rem] mx-auto px-4 sm:px-8 pt-12 md:pt-20">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div>
          <h1 id="hero-title" className="text-[clamp(2.5rem,5.4vw,4.5rem)] font-semibold leading-[1] tracking-[-.045em]">
            Turn a raw screenshot into a post-ready image.
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-(--secondary)">
            Paste a screenshot, add a background, a browser frame or a phone, mark it up, blur what&apos;s private,
            and export a PNG at 3×. It runs in your browser tab. Nothing is uploaded.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Link href="/editor" className="inline-flex items-center rounded-lg bg-(--violet) px-5 py-3 text-[15px] font-medium text-white hover:bg-(--violet-hover)">
              Open the editor
            </Link>
            <Link href="/editor#sample" className="text-[15px] font-medium underline underline-offset-4 decoration-(--line-strong) hover:decoration-current">
              or start from a sample
            </Link>
          </div>
          <p className="mt-6 text-sm text-(--secondary)">
            Free. No account. Then paste with <kbd className="font-mono text-[13px] rounded border border-(--line-strong) px-1.5 py-0.5 text-(--fg)">⌘V</kbd>
          </p>
        </div>
        <figure className="m-0">
          <Image
            src="/editor-sample.png"
            width={1440}
            height={900}
            priority
            sizes="(min-width: 1024px) 58vw, 100vw"
            alt="The ScreenToClean editor with a sample screenshot framed in a macOS window on a gradient background, with layout, frame and background controls"
            className="w-full h-auto rounded-xl border border-(--line-strong)"
          />
          <figcaption className="mt-3 text-[13px] text-(--secondary)">The editor, with the built-in sample open.</figcaption>
        </figure>
      </div>

      <div id="demo" className="mt-20 md:mt-28 grid gap-6 md:grid-cols-2 border-t border-(--line) pt-8">
        <figure className="m-0">
          <figcaption className="mb-3 font-mono text-[13px] text-(--secondary)">before · raw capture</figcaption>
          <div className="aspect-[16/9] grid place-items-center rounded-lg border border-(--line) bg-[#f3f3f6] overflow-hidden">
            <Image unoptimized src="/sample.svg" width={1440} height={740} alt="Unstyled screenshot of a code editor next to a mountain poster" className="w-full h-auto" />
          </div>
        </figure>
        <figure className="m-0">
          <figcaption className="mb-3 font-mono text-[13px] text-(--secondary)">after · gradient, macOS frame, 64 px padding</figcaption>
          <div className={styles.stage + " rounded-lg overflow-hidden"} style={{ background: styled.value }}>
            <div className={styles.frame}>
              <div className={styles.titlebar} />
              <Image unoptimized src="/sample.svg" width={1440} height={740} alt="The same screenshot in a macOS window frame with a shadow on a gradient background" />
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
