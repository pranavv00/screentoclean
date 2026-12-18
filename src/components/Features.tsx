import { Check } from "lucide-react";
import { features } from "./landing/content";

export default function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 md:py-28">
      <p className="text-sm font-semibold text-(--accent-text)">Features</p>
      <h2 id="features-title" className="mt-2 text-3xl sm:text-[2.6rem] leading-tight tracking-[-.045em] font-semibold max-w-2xl text-balance">
        Everything between &ldquo;screenshot&rdquo; and &ldquo;ready to post&rdquo;.
      </h2>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, body, items }) => (
          <article key={title} className="rounded-2xl border border-(--line) bg-(--surface) p-6">
            <span className="grid place-items-center size-10 rounded-xl bg-(--violet)/12 text-(--accent-text)" aria-hidden="true">
              <Icon size={20} />
            </span>
            <h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-(--secondary)">{body}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {items.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-(--accent-text)" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
