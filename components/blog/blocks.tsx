import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import type { BlogBlock, BlogPost, BlogSource } from "@/lib/blog/posts"

// Bausteine für redaktionelle Seiten: Blogbeiträge (app/blog/[slug]) und die
// Themenseiten (components/seo/topic-page.tsx). Eine Quelle für Aussehen und
// Link-Regeln, damit beide gleich aussehen.

/** Quellenverweise wie [1] oder [2, 3] als hochgestellte Links zur Quellenliste. */
function Refs({ text }: { text: string }) {
  const parts = text.split(/(\s?\[\d+(?:,\s?\d+)*\])/)
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\s?\[([\d,\s]+)\]$/)
        if (!m) return part
        const nums = m[1].split(",").map((n) => n.trim())
        return (
          <sup key={i} className="ml-0.5 text-[.7em] font-semibold">
            {nums.map((n, j) => (
              <span key={n}>
                {j > 0 && ","}
                <a href={`#quelle-${n}`} className="text-[var(--rv-green-deep)] hover:underline">
                  {n}
                </a>
              </span>
            ))}
          </sup>
        )
      })}
    </>
  )
}

/**
 * Fließtext mit internen Links im Format [Linktext](/pfad) und
 * Quellenverweisen. Nur Pfade auf der eigenen Seite, keine externen Adressen.
 */
function WithRefs({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\(\/[^)\s]*\))/)
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/)
        if (!m) return <Refs key={i} text={part} />
        return (
          <Link key={i} href={m[2]} className="font-semibold text-[var(--rv-green-deep)] underline decoration-[1.5px] underline-offset-2 hover:text-[var(--rv-ink)]">
            {m[1]}
          </Link>
        )
      })}
    </>
  )
}

function Block({ block }: { block: BlogBlock }) {
  switch (block.type) {
    case "h2":
      return (
        <h2 className="mt-11 mb-3.5 text-[clamp(1.25rem,2vw,1.5rem)] leading-[1.3] font-bold tracking-[-0.022em] text-[var(--rv-ink)]">
          {block.text}
        </h2>
      )
    case "h3":
      return (
        <h3 className="mt-8 mb-2.5 text-[1.08rem] leading-[1.4] font-bold tracking-[-0.015em] text-[var(--rv-ink)]">
          {block.text}
        </h3>
      )
    case "list":
      return (
        <ul className="my-5 flex flex-col gap-2.5">
          {(block.items ?? []).map((item) => (
            <li key={item} className="flex gap-3 text-[1.02rem] leading-[1.7] text-[var(--rv-ink-soft)]">
              <span className="mt-[.62em] h-1.5 w-1.5 flex-none rounded-full bg-[image:var(--rv-gradient)]" />
              <span><WithRefs text={item} /></span>
            </li>
          ))}
        </ul>
      )
    case "example":
      return (
        <div className="my-6 rounded-[var(--rv-radius-lg)] border border-[rgba(12,26,22,.10)] bg-white p-[20px_22px] text-[.97rem] leading-[1.7] whitespace-pre-line text-[var(--rv-ink-soft)] shadow-[0_1px_0_rgba(12,26,22,.04)]">
          <WithRefs text={block.text ?? ""} />
        </div>
      )
    case "quote":
      return (
        <blockquote className="my-7 rounded-[var(--rv-radius-lg)] border border-[rgba(12,26,22,.10)] bg-[var(--rv-mist)] p-[22px_24px] text-[1.05rem] leading-[1.6] font-semibold tracking-[-0.01em] text-[var(--rv-ink)]">
          <WithRefs text={block.text ?? ""} />
        </blockquote>
      )
    default:
      return (
        <p className="my-4 text-[1.02rem] leading-[1.75] text-[var(--rv-ink-soft)]"><WithRefs text={block.text ?? ""} /></p>
      )
  }
}

export function BlogBlocks({ blocks }: { blocks: BlogBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </>
  )
}

export function BlogSources({ sources }: { sources: BlogSource[] }) {
  if (!sources.length) return null
  return (
            <section className="mt-14 border-t border-[rgba(12,26,22,.10)] pt-8" aria-labelledby="quellen">
              <h2 id="quellen" className="text-[.78rem] font-bold tracking-[.1em] text-[var(--rv-ink)] uppercase">
                Quellen
              </h2>
              <ol className="mt-4 flex flex-col gap-2.5">
                {sources.map((s, i) => (
                  <li
                    key={i}
                    id={`quelle-${i + 1}`}
                    className="flex scroll-mt-24 gap-3 text-[.87rem] leading-[1.6] text-[var(--rv-muted)]"
                  >
                    <span className="w-5 flex-none text-right font-semibold text-[var(--rv-ink)]">{i + 1}.</span>
                    <span className="min-w-0 break-words">
                      {s.url ? (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-[rgba(12,26,22,.25)] underline-offset-2 transition-colors hover:text-[var(--rv-green-deep)]"
                        >
                          {s.label}
                        </a>
                      ) : (
                        s.label
                      )}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-[.82rem] leading-[1.6] text-[var(--rv-muted)]">
                Dieser Beitrag gibt einen allgemeinen Überblick und ersetzt keine Rechtsberatung im Einzelfall.
              </p>
            </section>
  )
}

export function RelatedPosts({ posts, title = "Weiterlesen" }: { posts: BlogPost[]; title?: string }) {
  if (!posts.length) return null
  return (
        <section className="border-t border-[rgba(12,26,22,.10)] bg-[var(--rv-mist)]">
          <div className="mx-auto max-w-[820px] px-4 py-12 sm:px-6">
            <h2 className="text-[.78rem] font-bold tracking-[.1em] text-[var(--rv-ink)] uppercase">
              {title}
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {posts.map((p) => (
                <Link
                  key={p.slug}
                  href={`/blog/${p.slug}`}
                  className="group flex flex-col gap-2.5 rounded-[var(--rv-radius-lg)] border border-[rgba(12,26,22,.10)] bg-white p-[22px_24px] transition-shadow duration-300 hover:shadow-[var(--rv-shadow)]"
                >
                  <span className="text-[.71rem] font-bold tracking-[.08em] text-[var(--rv-green-deep)] uppercase">
                    {p.category}
                  </span>
                  <span className="text-[1.02rem] leading-[1.35] font-bold tracking-[-0.02em] text-[var(--rv-ink)]">
                    {p.cardTitle ?? p.title}
                  </span>
                  <span className="line-clamp-3 text-[.87rem] leading-[1.58] text-[var(--rv-muted)]">
                    {p.excerpt}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-[.85rem] font-bold text-[var(--rv-ink)] transition-colors group-hover:text-[var(--rv-green-deep)]">
                    Beitrag öffnen
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={2.4} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
  )
}
