import { featureRows, longTail } from "./landing/content";

export default function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="max-w-[88rem] mx-auto px-4 sm:px-8 pt-24 md:pt-32">
      <h2 id="features-title" className="text-3xl sm:text-4xl font-semibold tracking-[-.035em] max-w-xl">
        What&apos;s in the editor
      </h2>
      <div className="mt-10">
        {featureRows.map(({ title, body, specs }) => (
          <div key={title} className="grid gap-4 md:gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] border-t border-(--line) py-8">
            <div>
              <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 max-w-sm leading-relaxed text-(--secondary)">{body}</p>
            </div>
            <dl className="divide-y divide-(--line)">
              {specs.map(([term, detail]) => (
                <div key={term} className="grid grid-cols-[10rem_1fr] sm:grid-cols-[12rem_1fr] gap-4 py-2.5 text-[15px]">
                  <dt className="font-medium">{term}</dt>
                  <dd className="text-(--secondary)">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <div className="border-t border-(--line) pt-8">
        <h3 className="text-xl font-semibold tracking-tight">Also included</h3>
        <dl className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 text-sm">
          {longTail.map(([term, detail]) => (
            <div key={term} className="flex justify-between gap-4 border-b border-(--line) py-2.5">
              <dt className="font-medium">{term}</dt>
              <dd className="text-right text-(--secondary) font-mono text-[13px]">{detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
