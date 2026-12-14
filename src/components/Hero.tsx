"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, MousePointer2, ShieldCheck } from "lucide-react";
import { backgroundPresets } from "@/data/backgrounds";
import styles from "./Hero.module.css";

const swatches = backgroundPresets.filter(({id}) => ["s1", "s4", "o2", "na2", "d1"].includes(id));

export default function Hero() {
  const [background, setBackground] = useState(swatches[0]);
  const [styled, setStyled] = useState(true);
  const sample = background.id === "s1" ? "/editor#sample" : "/editor#sample:" + background.id;

  return (
    <section className="px-4 sm:px-8 pt-12 md:pt-17">
      <div className="text-center">
        <h1 className="text-[clamp(2rem,6.15vw,4.875rem)] tracking-[-.065em] font-semibold leading-[1.05] text-balance">
          You build great products.<br />
          <span className="text-(--violet)">Make them look great.</span>
        </h1>
        <p className="mt-5 mx-auto max-w-[39rem] text-base md:text-lg leading-relaxed text-(--secondary) text-balance">
          Transform screenshots, screen recordings and code snippets into stunning product visuals, directly in your browser.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3 text-[15px] font-medium">
          <Link href="/editor" className="inline-flex items-center gap-3 bg-(--violet) hover:bg-[#5336ca] text-white px-5 py-3 rounded-lg shadow-sm">
            Start creating for free <ArrowRight size={17} />
          </Link>
          <Link href={sample} className="inline-flex items-center gap-2 bg-white hover:bg-[#f4f4fa] border border-black/15 px-5 py-3 rounded-lg shadow-xs">
            <MousePointer2 size={17} /> Try an interactive demo
          </Link>
        </div>
        <p className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2 text-(--secondary) text-xs sm:text-[13px] mt-5">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck size={15} /> Local processing</span>
          <span className="inline-flex items-center gap-1.5"><Check size={15} /> No signup</span>
          <span className="inline-flex items-center gap-1.5"><Check size={15} /> No watermark</span>
        </p>
      </div>

      <figure id="demo" className={styles.demo}>
        <figcaption className="flex items-center justify-between gap-2 px-2.5 py-3 sm:px-5">
          <div role="group" aria-label="Compare styling" className="flex p-1 rounded-lg bg-[#f0f0f5] text-xs sm:text-sm font-medium">
            {["Before", "After"].map(label => (
              <button
                key={label}
                aria-pressed={styled === (label === "After")}
                onClick={() => setStyled(label === "After")}
                className="cursor-pointer rounded-md px-2.5 sm:px-4 py-1.5 text-(--secondary) aria-pressed:bg-white aria-pressed:text-[#191923] aria-pressed:shadow-sm"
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
                className="size-6 sm:size-7 cursor-pointer rounded-full aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-[#191923] focus-visible:ring-5 focus-visible:ring-blue-300"
                onClick={() => {
                  setBackground(item);
                  setStyled(true);
                }}
              />
            ))}
          </div>
          <Link href={sample} className="hidden md:flex items-center gap-1.5 text-(--violet) font-medium text-sm hover:underline">
            Edit sample <ArrowRight size={16} />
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
