// Letzte inhaltliche Änderung der festen Seiten, für lastmod in der Sitemap
// und für die tägliche IndexNow-Meldung. Wer eine dieser Seiten inhaltlich
// ändert, zieht das Datum hier mit. Blog und Themenseiten tragen ihr Datum
// selbst (lib/blog/posts.ts, lib/seo/topics.ts).
export const STATIC_PAGES: Array<{ path: string; updatedAt: string; changeFrequency: "monthly" | "yearly"; priority: number }> = [
  { path: "/ki-transparenz", updatedAt: "2026-12-07", changeFrequency: "monthly", priority: 0.5 },
  { path: "/datenschutz", updatedAt: "2026-12-10", changeFrequency: "yearly", priority: 0.3 },
  { path: "/kontakt", updatedAt: "2026-11-05", changeFrequency: "yearly", priority: 0.4 },
  { path: "/impressum", updatedAt: "2026-12-10", changeFrequency: "yearly", priority: 0.3 },
  { path: "/agb", updatedAt: "2026-12-10", changeFrequency: "yearly", priority: 0.3 },
  { path: "/avv", updatedAt: "2026-12-10", changeFrequency: "yearly", priority: 0.3 },
]
