import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { heading, wrap } from "@/components/landing/Sections";
import { useCaseBySlug, useCases } from "@/components/landing/useCases";
import { SITE_NAME, SITE_URL } from "../../site";

export const dynamicParams = false;

export function generateStaticParams() {
  return useCases.map(({ slug }) => ({ useCase: slug }));
}

export async function generateMetadata({ params }: PageProps<"/[useCase]">): Promise<Metadata> {
  const item = useCaseBySlug.get((await params).useCase);
  if (!item) return {};
  const image = { url: item.image.src, width: item.image.width, height: item.image.height, alt: item.image.alt };
  return {
    title: item.title,
    description: item.description,
    alternates: { canonical: "/" + item.slug },
    openGraph: { title: item.title, description: item.description, url: "/" + item.slug, type: "article", images: [image] },
    twitter: { card: "summary_large_image", title: item.title, description: item.description, images: [image] },
  };
}

export default async function UseCasePage({ params }: PageProps<"/[useCase]">) {
  const item = useCaseBySlug.get((await params).useCase);
  if (!item) notFound();
  const url = SITE_URL + "/" + item.slug;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: item.h1,
      description: item.description,
      image: SITE_URL + item.image.src,
      tool: { "@type": "HowToTool", name: SITE_NAME },
      step: item.steps.map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: step.title,
        text: step.body,
        url: url + "#step-" + (index + 1),
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: item.faqs.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL + "/" },
        { "@type": "ListItem", position: 2, name: item.name, item: url },
      ],
    },
  ];
  const related = item.related.flatMap((slug) => useCaseBySlug.get(slug) ?? []);

  return (
    <div className="landing min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Navbar />
      <main id="main" tabIndex={-1} className="outline-none">
        <div className={wrap + " pt-16 md:pt-24"}>
          <nav aria-label="Breadcrumb" className="text-sm text-(--secondary)">
            <Link href="/" className="hover:text-(--fg) hover:underline">{SITE_NAME}</Link>
            <span aria-hidden="true" className="mx-2">/</span>
            <span aria-current="page">{item.name}</span>
          </nav>
          <h1 className="mt-6 text-4xl sm:text-6xl font-semibold tracking-[-.045em] leading-[1.02] max-w-4xl">{item.h1}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-(--secondary)">{item.lead}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Link href={item.cta.href} className="inline-flex items-center whitespace-nowrap rounded-lg bg-(--violet) px-5 py-3 text-[15px] font-medium text-white hover:bg-(--violet-hover)">
              {item.cta.text}
            </Link>
            {item.cta.href !== "/editor" && (
              <Link href="/editor" className="text-[15px] font-medium underline underline-offset-4 decoration-(--line-strong) hover:decoration-current">
                Open the editor
              </Link>
            )}
            <span className="text-sm text-(--secondary)">Free, no account, nothing uploaded</span>
          </div>
          <figure className="mt-14 border-t border-(--line) pt-8">
            <Image
              src={item.image.src}
              width={item.image.width}
              height={item.image.height}
              alt={item.image.alt}
              priority
              sizes="(min-width: 88rem) 84rem, 100vw"
              className="w-full h-auto max-w-5xl rounded-lg border border-(--line)"
            />
            <figcaption className="mt-3 font-mono text-[13px] text-(--secondary)">
              Captured from the editor · {item.image.width}×{item.image.height}
            </figcaption>
          </figure>
        </div>

        <section aria-labelledby="steps-title" className={wrap + " pt-24 md:pt-32"}>
          <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <h2 id="steps-title" className={heading}>Steps</h2>
            <ol className="divide-y divide-(--line) border-y border-(--line)">
              {item.steps.map(({ title, body }, index) => (
                <li key={title} id={"step-" + (index + 1)} className="grid grid-cols-[2.5rem_1fr] gap-2 py-5">
                  <span className="font-mono text-sm text-(--secondary) pt-1" aria-hidden="true">0{index + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                    <p className="mt-1 text-(--secondary)">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="limits-title" className={wrap + " pt-24 md:pt-32"}>
          <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <h2 id="limits-title" className={heading}>Good to know</h2>
            <ul className="divide-y divide-(--line) border-y border-(--line) text-[15px]">
              {item.limits.map((limit) => (
                <li key={limit} className="py-3 text-(--secondary)">{limit}</li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-title" className={wrap + " pt-24 md:pt-32"}>
          <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <h2 id="faq-title" className={heading}>Questions</h2>
            <dl className="divide-y divide-(--line) border-y border-(--line)">
              {item.faqs.map(({ question, answer }) => (
                <div key={question} className="py-4">
                  <dt className="font-medium">{question}</dt>
                  <dd className="mt-1 max-w-2xl leading-relaxed text-(--secondary)">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="related-title" className={wrap + " py-24 md:py-32"}>
          <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <h2 id="related-title" className={heading}>Related</h2>
            <ul className="divide-y divide-(--line) border-y border-(--line)">
              {related.map(({ slug, name, h1 }) => (
                <li key={slug}>
                  <Link href={"/" + slug} className="group grid sm:grid-cols-[16rem_1fr] gap-1 sm:gap-4 py-3">
                    <span className="font-medium group-hover:underline underline-offset-4">{name}</span>
                    <span className="text-(--secondary)">{h1}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
