import { TopicPage } from "@/components/seo/topic-page"
import { fitTitle, pageMetadata } from "@/lib/seo/page-metadata"
import { getTopic } from "@/lib/seo/topics"

// Themenseite, Inhalt in lib/seo/topics.ts (SEO-Audit 07.12.2026).
const topic = getTopic("/bewerbermanagement-software")

export const metadata = pageMetadata({
  title: fitTitle([topic.metaTitle, topic.shortName]),
  description: topic.metaDescription,
  path: topic.path,
  socialTitle: topic.title,
  extra: { keywords: topic.keywords },
})

export default function BewerbermanagementPage() {
  return <TopicPage topic={topic} />
}
