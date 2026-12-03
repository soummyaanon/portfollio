import fs from 'fs'
import path from 'path'
import { person } from '../src/data/profile'
import { getAllBlogPosts } from '../src/lib/blogs'

/**
 * RSS 2.0 feed of the writing at /feed.xml.
 *
 * Feed readers subscribe to it, and cross-posting sites (dev.to, Hashnode, Medium) import
 * from it: each imported post keeps this site's URL as its canonical link, so a copy
 * elsewhere credits the original here instead of competing with it. Full HTML goes in
 * <content:encoded>, with root-relative links and images made absolute, because a feed is
 * read away from this origin.
 */

const SITE = person.site
const FEED_URL = `${SITE}/feed.xml`

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** CDATA cannot contain its own terminator; split it across two sections. */
function cdata(value: string): string {
  return `<![CDATA[${value.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
}

function absolutize(html: string): string {
  return html.replace(/\b(src|href)="\/(?!\/)/g, `$1="${SITE}/`)
}

function rfc822(date: string): string {
  // Post dates are calendar days (YYYY-MM-DD); pin them to noon UTC so no time zone
  // moves a post onto the neighbouring day.
  return new Date(`${date}T12:00:00Z`).toUTCString()
}

async function main() {
  const posts = (await getAllBlogPosts())
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

  const items = posts.map((post) => {
    const url = `${SITE}/blogs/${post.slug}/`
    const categories = (post.tags ?? []).map((tag) => `      <category>${escapeXml(tag)}</category>`).join('\n')
    return [
      '    <item>',
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <pubDate>${rfc822(post.date)}</pubDate>`,
      `      <dc:creator>${escapeXml(person.name)}</dc:creator>`,
      `      <description>${escapeXml(post.description ?? post.excerpt)}</description>`,
      categories,
      `      <content:encoded>${cdata(absolutize(post.htmlContent))}</content:encoded>`,
      '    </item>',
    ]
      .filter(Boolean)
      .join('\n')
  })

  const lastBuild = posts[0] ? rfc822(posts[0].date) : new Date().toUTCString()
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(`${person.name} — Writing`)}</title>
    <link>${SITE}/blogs/</link>
    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(`Writing by ${person.name}, ${person.title}: AI agents, automation and building software.`)}</description>
    <language>en</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
${items.join('\n')}
  </channel>
</rss>
`

  fs.writeFileSync(path.join(process.cwd(), 'public', 'feed.xml'), xml)
  console.log(`✅ Generated feed.xml with ${posts.length} posts`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
