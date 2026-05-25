"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative pt-36 pb-24 overflow-hidden flex flex-col items-center">
      <div className="max-w-4xl mx-auto px-6 relative z-10 flex flex-col items-center text-center">
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-5xl md:text-7xl lg:text-[5.5rem] font-bold tracking-[-0.04em] mb-6 leading-[1.05] text-[#1a1a1a]"
        >
          The screenshot tool
          <br />
          <span className="text-[#1a1a1a]/30">
            built for creators.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="text-base md:text-lg text-[#1a1a1a]/50 max-w-xl mb-10 leading-relaxed"
        >
          A simple, reliable way to transform boring screenshots and videos
          into premium, presentation-ready visuals — in under 5 seconds.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            href="/editor"
            className="group inline-flex items-center gap-2 bg-[#1a1a1a] text-white px-7 py-3.5 rounded-full font-medium text-base hover:bg-[#333] transition-colors"
          >
            Get started <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </motion.div>
      </div>

      {/* Product Preview */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-4xl w-full mx-auto px-6 mt-16"
      >
        <div className="bg-white rounded-2xl border border-[#e5e0d8] shadow-[0_2px_40px_rgba(0,0,0,0.06)] overflow-hidden">
          {/* Mac-style titlebar */}
          <div className="px-5 py-3.5 flex items-center gap-2 border-b border-[#f0ece6]">
            <div className="w-3 h-3 rounded-full bg-[#ff5f56]" />
            <div className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
            <div className="w-3 h-3 rounded-full bg-[#27c93f]" />
          </div>
          {/* Dashboard mockup */}
          <div className="p-6 md:p-8">
            <div className="flex items-center gap-2 mb-6 text-[#1a1a1a]/60 text-sm font-medium">
              <div className="w-5 h-5 rounded bg-[#1a1a1a] flex items-center justify-center">
                <span className="text-white text-[10px] font-bold">S</span>
              </div>
              <span className="text-[#1a1a1a] font-semibold">ScreenToClean</span>
              <span className="text-[#1a1a1a]/30">/</span>
              <span>Editor</span>
            </div>
            {/* Stats row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
              {[
                { label: 'Screenshots styled', value: '2,847', sub: '1,203 this month' },
                { label: 'Avg. time', value: '4.2s', sub: 'Per screenshot' },
                { label: 'Formats', value: 'PNG · JPG · WebP', sub: 'MP4 · MOV · WebM' },
                { label: 'Privacy', value: '100%', sub: 'Client-side only' },
              ].map((stat, i) => (
                <div key={i} className="border border-[#ebe7e0] rounded-xl p-4">
                  <div className="text-xs text-[#1a1a1a]/40 mb-1.5">{stat.label}</div>
                  <div className="text-xl font-bold text-[#1a1a1a] mb-0.5">{stat.value}</div>
                  <div className="text-xs text-[#1a1a1a]/35">{stat.sub}</div>
                </div>
              ))}
            </div>
            {/* Progress bars */}
            <div className="border border-[#ebe7e0] rounded-xl p-4">
              <div className="text-sm font-semibold text-[#1a1a1a] mb-3">Feature usage</div>
              {[
                { name: 'Gradients', pct: 72, color: 'bg-[#1a1a1a]' },
                { name: 'Browser frames', pct: 58, color: 'bg-[#1a1a1a]/70' },
                { name: 'Auto zoom', pct: 34, color: 'bg-[#1a1a1a]/40' },
              ].map((bar, i) => (
                <div key={i} className="mb-2.5 last:mb-0">
                  <div className="flex justify-between text-xs text-[#1a1a1a]/50 mb-1">
                    <span>{bar.name}</span>
                    <span>{bar.pct}%</span>
                  </div>
                  <div className="h-2 bg-[#f0ece6] rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${bar.color}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${bar.pct}%` }}
                      transition={{ duration: 1.2, delay: 0.6 + i * 0.15, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
