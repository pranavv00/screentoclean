"use client";

import { motion } from "framer-motion";
import { Palette, Monitor, Layers, Zap, Video, Shield, Sparkles, MousePointer2 } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export default function Features() {
  const features = [
    {
      icon: <Palette className="w-5 h-5" />,
      title: "Beautiful backgrounds",
      description: "Curated gradients, mesh patterns, and solid colors that make any screenshot pop instantly.",
      stat: "40+",
      statLabel: "presets",
    },
    {
      icon: <Monitor className="w-5 h-5" />,
      title: "Browser frames",
      description: "Wrap your content in macOS, Windows, or Arc browser frames with a single click.",
      stat: "4",
      statLabel: "frame styles",
    },
    {
      icon: <Layers className="w-5 h-5" />,
      title: "Smart shadows & padding",
      description: "Cinematic depth with perfectly tuned drop shadows and auto-calculated spacing.",
      stat: "0",
      statLabel: "manual work",
    },
    {
      icon: <Zap className="w-5 h-5" />,
      title: "Instant export",
      description: "Everything runs in your browser. No uploads, no servers. Instant high-res PNG, WebP, or JPEG.",
      stat: "<1s",
      statLabel: "export time",
    },
  ];

  const steps = [
    {
      title: "Drop your screenshot",
      description: "Drag and drop any screenshot, image, or screen recording into the editor. Supports PNG, JPG, WebP, MP4, MOV, and WebM.",
    },
    {
      title: "Pick a style",
      description: "Choose from curated presets or fine-tune backgrounds, shadows, padding, and browser frames. Apply device mockups for mobile content.",
    },
    {
      title: "Export & share",
      description: "Download as a high-res image or video. Everything happens client-side — your files never leave your device.",
    },
    {
      title: "Auto zoom (videos)",
      description: "For screen recordings, the editor automatically detects cursor movement and applies smooth zoom-follow effects for professional demos.",
    },
  ];

  const trustFeatures = [
    {
      icon: <Shield className="w-5 h-5" />,
      title: "100% client-side",
      description: "Your files never leave your browser. Zero server uploads, zero data collection.",
    },
    {
      icon: <Video className="w-5 h-5" />,
      title: "Video support",
      description: "Style screen recordings with backgrounds, frames, and auto-zoom — then export as video.",
    },
    {
      icon: <Sparkles className="w-5 h-5" />,
      title: "Device mockups",
      description: "iPhone, iPad, and dual-phone mockups to showcase mobile apps and responsive designs.",
    },
    {
      icon: <MousePointer2 className="w-5 h-5" />,
      title: "Cursor tracking",
      description: "Smart motion detection follows cursor activity for smooth, professional zoom effects.",
    },
    {
      icon: <Palette className="w-5 h-5" />,
      title: "One-click presets",
      description: "Master presets that set background, frame, shadows, and spacing in a single click.",
    },
    {
      icon: <Zap className="w-5 h-5" />,
      title: "Screen recorder",
      description: "Built-in screen recorder with cursor tracking. Record, style, and export — all in one tool.",
    },
  ];

  return (
    <>
      {/* Features Section */}
      <section id="features" className="py-24 relative z-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="mb-14">
            <p className="text-sm font-medium text-[#1a1a1a]/40 mb-3">Features</p>
            <h2 className="text-3xl md:text-5xl font-bold tracking-[-0.03em] text-[#1a1a1a] mb-4 leading-tight">
              Everything you need to<br />make screenshots shine
            </h2>
            <p className="text-[#1a1a1a]/45 text-base md:text-lg max-w-lg">
              Built for creators, developers, and marketers who care about how their work looks.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {features.map((feature, i) => (
              <motion.div
                key={i}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-40px" }}
                variants={fadeUp}
                className="bg-[#eee9e1] rounded-2xl p-6 md:p-7 border border-[#e5e0d8]/60 group hover:bg-[#eae4dc] transition-colors"
              >
                <div className="flex items-start justify-between mb-8">
                  <div className="w-11 h-11 rounded-xl bg-[#1a1a1a] flex items-center justify-center text-white">
                    {feature.icon}
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#1a1a1a]">{feature.stat}</div>
                    <div className="text-xs text-[#1a1a1a]/35">{feature.statLabel}</div>
                  </div>
                </div>
                <h3 className="text-lg font-bold text-[#1a1a1a] mb-1.5">{feature.title}</h3>
                <p className="text-[#1a1a1a]/50 text-sm leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-24 relative z-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="mb-14">
            <p className="text-sm font-medium text-[#1a1a1a]/40 mb-3">How it works</p>
            <h2 className="text-3xl md:text-5xl font-bold tracking-[-0.03em] text-[#1a1a1a] mb-4 leading-tight">
              Get up and running in minutes
            </h2>
            <p className="text-[#1a1a1a]/45 text-base">
              Four simple steps to presentation-ready visuals.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-40px" }}
                variants={fadeUp}
              >
                <div className="text-6xl font-bold text-[#1a1a1a]/[0.06] tracking-[-0.04em] mb-3">
                  {String(i + 1).padStart(2, '0')}
                </div>
                <h3 className="text-base font-bold text-[#1a1a1a] mb-2">{step.title}</h3>
                <p className="text-sm text-[#1a1a1a]/45 leading-relaxed">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="py-24 relative z-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="mb-14">
            <p className="text-sm font-medium text-[#1a1a1a]/40 mb-3">Capabilities</p>
            <h2 className="text-3xl md:text-5xl font-bold tracking-[-0.03em] text-[#1a1a1a] mb-4 leading-tight">
              Powerful & private by design
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trustFeatures.map((feature, i) => (
              <motion.div
                key={i}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-40px" }}
                variants={fadeUp}
                className="bg-[#eee9e1] rounded-2xl p-6 border border-[#e5e0d8]/60"
              >
                <div className="w-11 h-11 rounded-xl bg-[#1a1a1a] flex items-center justify-center text-white mb-5">
                  {feature.icon}
                </div>
                <h3 className="text-base font-bold text-[#1a1a1a] mb-1.5">{feature.title}</h3>
                <p className="text-sm text-[#1a1a1a]/45 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
