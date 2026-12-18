"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Lock, Play } from "lucide-react";
import { backgroundPresets } from "@/data/backgrounds";
import styles from "./Hero.module.css";

const swatches = backgroundPresets.filter(({id}) => ["s1", "s4", "o2", "na2", "d1"].includes(id));

export default function Hero() {
  const [background, setBackground] = useState(swatches[0]);
  const [styled, setStyled] = useState(true);
  const sample = background.id === "s1" ? "/editor#sample" : "/editor#sample:" + background.id;

  return (
    <section aria-labelledby="hero-title" className="relative isolate px-4 sm:px-8 pt-12 md:pt-20">
      <div className={styles.glow} aria-hidden="true" />
      <div className="text-center max-w-4xl mx-auto">
        <p className="inline-flex items-center gap-2 rounded-full border border-(--line-strong) bg-(--surface) px-3 py-1 text-xs sm:text-[13px] font-medium text-(--secondary)">
          <span className="size-1.5 rounded-full bg-(--violet)" aria-hidden="true" />
          Free screenshot and screen recording editor
        </p>
        <h1 id="hero-title" className="mt-5 text-[clamp(2.25rem,6.4vw,4.75rem)] tracking-[-.055em] font-semibold leading-[1.03] text-balance">
          Make your screenshots look <span className="text-(--accent-text)">launch-ready.</span>
        </h1>
        <p className="mt-5 mx-auto max-w-[40rem] text-base md:text-lg leading-relaxed text-(--secondary) text-balance">
          Add backgrounds, browser frames and device mockups, annotate and redact, then export at the exact size every channel wants. All in your browser, in under a minute.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3 text-[15px] font-medium">
          <Link href="/editor" className="inline-flex justify-center items-center gap-2.5 bg-(--violet) hover:bg-(--violet-hover) text-white px-5 py-3 rounded-lg shadow-sm">
            Open the editor, it&apos;s free <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link href={sample} className="inline-flex justify-center items-center gap-2 bg-(--surface) hover:bg-(--surface-2) border border-(--line-strong) px-5 py-3 rounded-lg shadow-xs">
            <Play size={16} aria-hidden="true" /> Try it with a sample
          </Link>
        </div>
        <p className="mt-5 text-(--secondary) text-[13px] text-balance">
          <Lock size={14} aria-hidden="true" className="inline -mt-0.5 mr-1.5" />
          No account. No upload. Your images never leave your device.
        </p>
      </div>

      <figure id="demo" className={styles.demo}>
        <figcaption className="flex items-center justify-between gap-2 px-2.5 py-3 sm:px-5">
          <div role="group" aria-label="Compare styling" className="flex p-1 rounded-lg bg-(--surface-2) text-xs sm:text-sm font-medium">
            {["Before", "After"].map(label => (
              <button
                key={label}
                aria-pressed={styled === (label === "After")}
                onClick={() => setStyled(label === "After")}
                className="cursor-pointer rounded-md px-2.5 sm:px-4 py-1.5 text-(--secondary) aria-pressed:bg-(--surface) aria-pressed:text-(--fg) aria-pressed:shadow-sm"
              >
                {label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Background" className="flex items-center gap-1.5 sm:gap-3">
            <span className="hidden sm:block text-sm font-medium text-(--secondary)">Background</span>
            {swatches.map(item => (
              <button
                key={item.id}
                aria-label={item.name}
                title={item.name}
                aria-pressed={styled && item.id === background.id}
                style={{background: item.value}}
                className="size-6 sm:size-7 cursor-pointer rounded-full ring-1 ring-black/10 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-(--fg)"
                onClick={() => {
                  setBackground(item);
                  setStyled(true);
                }}
              />
            ))}
          </div>
          <Link href={sample} className="hidden md:flex items-center gap-1.5 text-(--accent-text) font-medium text-sm hover:underline">
            Edit this sample <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </figcaption>
        <div className={styles.stage} style={{background: styled ? background.value : "#f3f3f6"}}>
          <div className={styled ? styles.frame : styles.original}>
            {styled && <div className={styles.titlebar} />}
            <Image unoptimized loading="eager" src="/sample.svg" width={1440} height={740} alt="Sample screenshot of a code editor and a mountain poster preview" />
          </div>
        </div>
      </figure>
    </section>
  );
}
