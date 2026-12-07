import { BlogBlocks, BlogSources, RelatedPosts } from "@/components/blog/blocks"
import { BlogFooter, BlogHeader } from "@/components/blog/blog-chrome"
import { formatBlogDate, getAllPosts } from "@/lib/blog/posts"
import { OG_IMAGE } from "@/lib/seo/page-metadata"
import { ORG_ID, SOFTWARE_ID, WEBSITE_ID, breadcrumbJsonLd } from "@/lib/seo/site-schema"
import type { Topic } from "@/lib/seo/topics"
import { absoluteUrl } from "@/lib/site"

// ─────────────────────────────────────────────────────────────────────────────
// Themenseite (lib/seo/topics.ts) im Aussehen eines Blogbeitrags: dieselbe
// Kopf- und Fußzeile, dieselben Blöcke, Quellen und „Weiterlesen“. Neu ist nur
// der Abschnitt mit häufigen Fragen. Alles serverseitig gerendert, ohne
// Client-Code, damit auch Crawler ohne JavaScript den vollen Text sehen.
// ─────────────────────────────────────────────────────────────────────────────

export function topicJsonLd(topic: Topic) {
  const url = absoluteUrl(topic.path)
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: topic.title,
        description: topic.metaDescription,
        inLanguage: "de",
        dateModified: topic.updatedAt,
        keywords: topic.keywords.join(", "),
        primaryImageOfPage: { "@type": "ImageObject", url: absoluteUrl(OG_IMAGE.url) },
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": SOFTWARE_ID },
        publisher: { "@id": ORG_ID },
        ...(topic.sources.length
          ? { citation: topic.sources.map((s) => (s.url ? { "@type": "CreativeWork", name: s.label, url: s.url } : s.label)) }
          : {}),
      },
      breadcrumbJsonLd([{ name: topic.shortName, path: topic.path }]),
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: topic.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  }
}

export function TopicPage({ topic }: { topic: Topic }) {
  const posts = getAllPosts()
  const related = topic.related.map((slug) => posts.find((p) => p.slug === slug)).filter((p) => p !== undefined)

  return (
    <div className="min-h-screen bg-white font-sans">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(topicJsonLd(topic)).replace(/</g, "\\u003c") }} />
      <BlogHeader />

      <main>
        <div className="relative overflow-hidden border-b border-[rgba(12,26,22,.10)] bg-[var(--rv-mist)]">
          <div className="rv-patternbg" data-pattern="rings" />
          <div className="relative z-[1] mx-auto max-w-[820px] px-4 py-[clamp(48px,6vw,76px)] sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-white px-3 py-[5px] text-[.71rem] font-bold tracking-[.08em] text-[var(--rv-green-deep)] uppercase shadow-[var(--rv-shadow-sm)]">
                {topic.eyebrow}
              </span>
              <span className="text-[.82rem] text-[var(--rv-muted)]">Stand: {formatBlogDate(topic.updatedAt)}</span>
            </div>
            <h1 className="mt-5 text-[clamp(1.9rem,4vw,2.6rem)] leading-[1.15] font-bold tracking-[-0.03em] text-[var(--rv-ink)]">
              {topic.title}
            </h1>
            <p className="mt-4 text-[clamp(1rem,1.3vw,1.14rem)] leading-[1.65] text-[var(--rv-muted)]">{topic.excerpt}</p>
          </div>
        </div>

        <article className="mx-auto max-w-[820px] px-4 py-[clamp(40px,5vw,64px)] sm:px-6">
          <BlogBlocks blocks={topic.blocks} />

          <section className="mt-12" aria-labelledby="fragen">
            <h2 id="fragen" className="mt-11 mb-3.5 text-[clamp(1.25rem,2vw,1.5rem)] leading-[1.3] font-bold tracking-[-0.022em] text-[var(--rv-ink)]">
              Häufige Fragen
            </h2>
            {topic.faqs.map((f) => (
              <div key={f.q}>
                <h3 className="mt-8 mb-2.5 text-[1.08rem] leading-[1.4] font-bold tracking-[-0.015em] text-[var(--rv-ink)]">{f.q}</h3>
                <p className="my-4 text-[1.02rem] leading-[1.75] text-[var(--rv-ink-soft)]">{f.a}</p>
              </div>
            ))}
          </section>

          <BlogSources sources={topic.sources} />
        </article>

        <RelatedPosts posts={related} title="Mehr zum Thema" />
      </main>

      <BlogFooter />
    </div>
  )
}
