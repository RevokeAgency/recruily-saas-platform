import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Clock3 } from "lucide-react"

import { BLOG_POSTS, getAllPosts, getPost, formatBlogDate, readingMinutes } from "@/lib/blog/posts"
import { BlogBlocks, BlogSources, RelatedPosts } from "@/components/blog/blocks"
import { BlogHeader, BlogFooter } from "@/components/blog/blog-chrome"
import { absoluteUrl } from "@/lib/site"
import { fitTitle, OG_IMAGE } from "@/lib/seo/page-metadata"
import { WEBSITE_ID, breadcrumbJsonLd } from "@/lib/seo/site-schema"

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) return { title: { absolute: "Beitrag nicht gefunden | Revetly" } }

  return {
    // Kurzer Titel für Suchergebnisse (höchstens 60 Zeichen), der volle
    // Titel bleibt H1 und Vorschaukarte.
    title: { absolute: fitTitle([post.metaTitle ?? "", post.title]) },
    description: post.metaDescription,
    keywords: post.keywords,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.metaDescription,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt ?? post.publishedAt,
      authors: [post.author],
      siteName: "Revetly",
      locale: "de_DE",
      url: `/blog/${post.slug}`,
      images: [{ url: "/revetly/og-image.jpg", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.metaDescription,
      images: ["/revetly/og-image.jpg"],
    },
  }
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) notFound()

  // Thematisch passende Beiträge zuerst (post.related), aufgefüllt mit den neuesten.
  const others = getAllPosts().filter((p) => p.slug !== post.slug)
  const related = [
    ...(post.related ?? []).map((slug) => others.find((p) => p.slug === slug)).filter((p) => p !== undefined),
    ...others,
  ]
    .filter((p, i, all) => all.findIndex((q) => q.slug === p.slug) === i)
    .slice(0, 2)

  // Strukturierte Daten: Google erkennt den Beitrag damit als Artikel und kann
  // Datum, Titel und Beschreibung direkt aus der Seite übernehmen.
  const article = {
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    inLanguage: "de-AT",
    keywords: post.keywords.join(", "),
    articleSection: post.category,
    author: { "@type": "Person", name: post.author },
    image: [absoluteUrl(OG_IMAGE.url)],
    url: absoluteUrl(`/blog/${post.slug}`),
    publisher: {
      "@type": "Organization",
      name: "Revetly",
      logo: { "@type": "ImageObject", url: absoluteUrl("/icon-512.png") },
    },
    citation: post.sources.map((s) => (s.url ? { "@type": "CreativeWork", name: s.label, url: s.url } : s.label)),
    mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(`/blog/${post.slug}`) },
    isPartOf: { "@id": WEBSITE_ID },
  }
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [article, breadcrumbJsonLd([{ name: "Blog", path: "/blog" }, { name: post.title, path: `/blog/${post.slug}` }])],
  }

  return (
    <div className="min-h-screen bg-white font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <BlogHeader />

      <main>
        <div className="relative overflow-hidden border-b border-[rgba(12,26,22,.10)] bg-[var(--rv-mist)]">
          <div className="rv-patternbg" data-pattern="rings" />
          <div className="relative z-[1] mx-auto max-w-[820px] px-4 py-[clamp(48px,6vw,76px)] sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-white px-3 py-[5px] text-[.71rem] font-bold tracking-[.08em] text-[var(--rv-green-deep)] uppercase shadow-[var(--rv-shadow-sm)]">
                {post.category}
              </span>
              <span className="text-[.82rem] text-[var(--rv-muted)]">{formatBlogDate(post.publishedAt)}</span>
              <span className="inline-flex items-center gap-1 text-[.82rem] text-[var(--rv-muted)]">
                <Clock3 className="h-3.5 w-3.5" strokeWidth={2.2} />
                {readingMinutes(post)} Min. Lesezeit
              </span>
            </div>
            <h1 className="mt-5 text-[clamp(1.9rem,4vw,2.6rem)] leading-[1.15] font-bold tracking-[-0.03em] text-[var(--rv-ink)]">
              {post.title}
            </h1>
            <p className="mt-4 text-[clamp(1rem,1.3vw,1.14rem)] leading-[1.65] text-[var(--rv-muted)]">
              {post.excerpt}
            </p>
            <p className="mt-6 text-[.88rem] text-[var(--rv-muted)]">
              Von <span className="font-semibold text-[var(--rv-ink)]">{post.author}</span>
              {post.updatedAt && post.updatedAt !== post.publishedAt && (
                <> · Aktualisiert am {formatBlogDate(post.updatedAt)}</>
              )}
            </p>
          </div>
        </div>

        <article className="mx-auto max-w-[820px] px-4 py-[clamp(40px,5vw,64px)] sm:px-6">
          <BlogBlocks blocks={post.blocks} />

          <BlogSources sources={post.sources} />
        </article>

        <RelatedPosts posts={related} />
      </main>

      <BlogFooter />
    </div>
  )
}
