import fs from 'node:fs'
import path from 'node:path'

import { person } from '../src/data/profile'

const outputRoot = path.join(process.cwd(), 'out')

function read(relativePath: string): string {
  const filePath = path.join(outputRoot, relativePath)
  if (!fs.existsSync(filePath)) throw new Error(`Missing output: ${relativePath}`)

  const content = fs.readFileSync(filePath, 'utf8')
  if (content.trim().length === 0) throw new Error(`Empty output: ${relativePath}`)
  return content
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function textFromHtml(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const homepage = read('index.html')
const headings = [...homepage.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)]
assert(headings.length === 1, 'Homepage must contain exactly one H1')
assert(
  textFromHtml(headings[0]?.[1] ?? '') === 'Soumyaranjan Panda',
  'Homepage H1 must expose the spaced canonical name',
)
const homepageText = textFromHtml(homepage)
assert(homepageText.length > 500, 'Homepage raw HTML must exceed 500 text characters')
assert(homepageText.includes('Wybit'), 'Homepage raw HTML must include the former Wybit role')

const notFound = read('404.html')
for (const recoveryTarget of ['/sitemap.xml', '/llms.txt', '/llms-full.txt']) {
  assert(notFound.includes(`href="${recoveryTarget}"`), `404 page must link to ${recoveryTarget}`)
}

const sitemap = read('sitemap.xml')
const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])
const offSite = locs.filter((loc) => !loc.startsWith(`${person.site}/`))
assert(offSite.length === 0, `Sitemap URLs must use ${person.site}: ${offSite.join(', ')}`)
const sitemapUrls = locs.map((loc) => loc.slice(person.site.length))
assert(sitemapUrls.length > 0, 'Sitemap must list at least one page')
for (const pathname of sitemapUrls) {
  const relativePath = pathname === '/' ? 'index.html' : `${pathname.replace(/^\/|\/$/g, '')}/index.html`
  read(relativePath)
}

// Canonicals are what consolidate www and *.vercel.app onto one host; a stale one points
// every alias at the wrong domain.
for (const pathname of sitemapUrls) {
  const relativePath = pathname === '/' ? 'index.html' : `${pathname.replace(/^\/|\/$/g, '')}/index.html`
  const canonical = read(relativePath).match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  assert(canonical === `${person.site}${pathname}`, `${pathname} canonical is ${canonical}`)
}

assert(
  read('robots.txt').includes(`Sitemap: ${person.site}/sitemap.xml`),
  'robots.txt must point at the canonical sitemap',
)
for (const machineFile of ['llms.txt', 'llms-full.txt']) {
  read(machineFile)
}

// IndexNow ownership key: the file must serve exactly the key scripts/indexnow.mjs submits.
const indexNowKey = 'ebb5148f0c80de071ed021fc9e182a16'
assert(read(`${indexNowKey}.txt`).trim() === indexNowKey, 'The IndexNow key file must contain its key')
assert(fs.readFileSync(path.join(process.cwd(), 'scripts', 'indexnow.mjs'), 'utf-8').includes(`'${indexNowKey}'`), 'scripts/indexnow.mjs must submit the published key')

// The RSS feed: every post, by its canonical URL, with absolute links in the full content.
const feed = read('feed.xml')
assert(feed.includes('<rss version="2.0"'), 'feed.xml must be RSS 2.0')
assert(feed.includes(`<atom:link href="${person.site}/feed.xml" rel="self"`), 'feed.xml must declare its own URL')
assert(!/(src|href)="\/(?!\/)/.test(feed), 'feed.xml must not contain root-relative links')
assert(homepage.includes('type="application/rss+xml" href="/feed.xml"'), 'Homepage must advertise the RSS feed')


// Agent-facing files: Markdown twins with frontmatter, scoped llms.txt files, the trust pages
// and the WebMCP script with its data.
function markdownTwin(relativePath: string) {
  const markdown = read(relativePath)
  assert(markdown.startsWith('---\ntitle: '), `${relativePath} must open with frontmatter carrying a title`)
  assert(/\ncanonical: https:\/\//.test(markdown), `${relativePath} frontmatter must carry a canonical URL`)
  assert(/\n# /.test(markdown), `${relativePath} must contain a Markdown heading`)
}
markdownTwin('index.md')
for (const pathname of sitemapUrls.filter((url) => url !== '/' && !url.startsWith('/hi/'))) {
  const bare = pathname.replace(/^\/|\/$/g, '')
  markdownTwin(`${bare}.md`)
  markdownTwin(`${bare}/index.md`)
  const html = read(`${bare}/index.html`)
  assert(
    html.includes(`<link rel="alternate" type="text/markdown" href="${person.site}/${bare}.md"/>`) ||
      html.includes(`<link rel="alternate" type="text/markdown" href="/${bare}.md"/>`),
    `${pathname} must advertise its Markdown twin`,
  )
}
assert(homepage.includes('type="text/markdown"'), 'Homepage must advertise /index.md')
for (const href of ['/about/', '/hire/', '/developers/', '/contact/', '/privacy/']) {
  assert(homepage.includes(`href="${href}"`), `Homepage must link to ${href}`)
}
assert(homepage.includes('src="/webmcp.js"'), 'Homepage must load /webmcp.js')
for (const scoped of ['developers/llms.txt', 'projects/llms.txt', 'blogs/llms.txt']) {
  assert(read(scoped).startsWith('# '), `${scoped} must start with a Markdown heading`)
  assert(read('llms.txt').includes(`${person.site}/${scoped}`), `llms.txt must link to ${scoped}`)
}
for (const file of ['agents.md', 'auth.md', '404.md']) {
  assert(read(file).startsWith('# '), `${file} must start with a Markdown heading`)
}
const ard = JSON.parse(read('.well-known/ard.json')) as { specVersion?: string; entries: { identifier: string; displayName: string; type: string; url?: string }[] }
assert(ard.entries.length > 0, 'ard.json must list entries')
assert(Boolean(ard.specVersion), 'ard.json must carry specVersion')
for (const entry of ard.entries) {
  assert(entry.identifier.startsWith('urn:air:soumyapanda.dev:'), `ARD identifier ${entry.identifier} must be a urn:air on this domain`)
  assert(Boolean(entry.displayName && entry.type && entry.url), `ARD entry ${entry.identifier} needs displayName, type and url`)
  assert(fs.existsSync(path.join(outputRoot, new URL(entry.url!).pathname)), `ARD entry ${entry.identifier} points at a missing file`)
}
assert(read('contact/index.html').includes(`mailto:${person.email}`), '/contact must offer email')
assert(read('about/index.html').includes(`<h1`) && read('about/index.html').includes(`About ${person.name}`), '/about must name the person in its heading')
assert(read('about/index.html').includes('"FAQPage"'), '/about must carry its FAQPage structured data')
assert(read('hire/index.html').includes(`mailto:${person.email}`), '/hire must offer email')
assert(read('hire/index.html').includes('"Service"') && read('hire/index.html').includes('"FAQPage"'), '/hire must carry its Service and FAQPage structured data')
const webmcp = read('webmcp.js')
assert(/document\.modelContext\.registerTool\(\{\s*name: '/.test(webmcp), 'webmcp.js must register tools literally')
JSON.parse(read('webmcp-data.json'))

console.log(
  `✅ Verified ${sitemapUrls.length} public pages, 404 recovery, homepage no-JS content, machine-readable files, Markdown twins and agent files`,
)
