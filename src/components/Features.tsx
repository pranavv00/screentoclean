import { ArrowRight, AppWindow, Video, Smartphone, Plus } from "lucide-react";
import Link from "next/link";

const guides = [
  {
    icon: AppWindow,
    title: "Document a feature",
    description: "Paste a screenshot of your app or code editor. Add a browser frame, then adjust the padding so readers can see the details.",
  },
  {
    icon: Video,
    title: "Record a walkthrough",
    description: "Share a tab or window and run through the steps. Try auto zoom to draw attention to movement, then check the result before you export.",
  },
  {
    icon: Smartphone,
    title: "Show a mobile design",
    description: "Drop in a portrait screenshot and choose a phone frame. Use a vertical canvas for stories or a square one for a launch post.",
  },
];

const questions = [
  ["What happens to my files?", "The editor decodes and renders media in your browser. Screen recordings stay in local browser storage. Saving a screenshot project keeps the original, including anything you masked. Share the exported image instead."],
  ["Can I use the editor for free?", "Yes. You can open the editor, record and export without an account. ScreenToClean adds no watermark."],
  ["How does auto zoom work?", "For imported clips, the editor estimates where to zoom from visual changes. It can miss small movements or pick up unrelated animation. Turn it off if the focus moves too often."],
  ["Which format should I choose?", "PNG keeps small text sharp and supports transparency. JPEG works well for photos. Try WebP for a smaller image. Video export depends on the codecs your browser can encode."],
  ["Why can't I record my screen?", "Capture requires a supported browser and your permission. Try a desktop browser, check screen recording permissions in your system settings or import a recording you already have."],
];

export default function Features() {
  return (
    <div className="max-w-6xl px-6 sm:px-8 mx-auto">
      <section id="guide" className="py-16 md:py-24">
        <h2 className="text-3xl sm:text-4xl tracking-[-.045em] font-semibold">What are you making?</h2>
        <div className="grid gap-8 md:grid-cols-3 mt-10">
          {guides.map(({icon: Icon, title, description}) => (
            <article key={title} className="border-t border-black/10 pt-6">
              <Icon size={24} className="text-(--violet)" />
              <h3 className="text-lg font-semibold tracking-tight mt-5 mb-2">{title}</h3>
              <p className="text-(--secondary) text-[15px] leading-relaxed">{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="faq" className="border-y border-black/10 py-14 md:py-20 grid md:grid-cols-[1fr_2fr] gap-8">
        <h2 className="text-3xl sm:text-4xl tracking-[-.045em] font-semibold">FAQ</h2>
        <div className="divide-y divide-black/10">
          {questions.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex cursor-pointer items-center justify-between gap-4 py-5 font-semibold tracking-tight [&::-webkit-details-marker]:hidden">
                {question}
                <Plus size={18} className="shrink-0 group-open:rotate-45" />
              </summary>
              <p className="text-(--secondary) pb-6 leading-relaxed">{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="text-center py-20 md:py-28">
        <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-.05em] mb-7">Show what you built.</h2>
        <Link href="/editor" className="inline-flex items-center gap-3 bg-(--violet) hover:bg-[#5336ca] text-white font-medium px-5 py-3 rounded-lg">
          Open the editor <ArrowRight size={17} />
        </Link>
      </section>
    </div>
  );
}
