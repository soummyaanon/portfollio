/**
 * Generates public/llms.txt and public/llms-full.txt from src/data/profile.ts.
 *
 * Written into public/ at build time rather than served from a route handler, because
 * next.config.ts sets `trailingSlash: true` — a route handler would be emitted at
 * `/llms.txt/`, which breaks the convention crawlers look for.
 *
 * llms.txt      — a short index: who this is, and where the detail lives.
 * llms-full.txt — the complete record, including full blog post text.
 */

import fs from 'fs'
import path from 'path'
import {
  currentRole,
  education,
  formatPeriod,
  person,
  projectPath,
  projects,
  roles,
  skills,
  now,
  studio,
} from '../src/data/profile'
import { getAllBlogPosts } from '../src/lib/blogs'
import { WEBMCP_TOOLS } from '../src/lib/webmcp'
import { historyClaims, profileProofs, projectProofs } from '../src/data/verify'

const BASE_URL = person.site

/**
 * The title as it reads mid-sentence: "an AI engineer", "a software engineer". Only the
 * first word is lowered, and only when it is not an acronym, so "AI" keeps its capitals;
 * the article follows the sound of the first letter.
 */
function titleInSentence(title: string): string {
  const [first = '', ...rest] = title.split(' ')
  const word = first === first.toUpperCase() ? first : first.toLowerCase()
  const phrase = [word, ...rest.map((part) => part.toLowerCase())].join(' ')
  const article = /^[aeiou]/i.test(phrase) || /^[AEFHILMNORSX][A-Z]/.test(word) ? 'an' : 'a'
  return `${article} ${phrase}`
}

function summaryLine(): string {
  return (
    `${person.name} is ${titleInSentence(person.title)} and builder making ` +
    `${person.focus.slice(0, -1).join(', ')}, and ${person.focus.at(-1)} that make life easier. ` +
    `Based in ${person.location} (${person.timezone}).`
  )
}

export function buildIndex(posts: Awaited<ReturnType<typeof getAllBlogPosts>>): string {
  const out: string[] = []

  out.push(`# ${person.name}`)
  out.push('')
  out.push(`> ${summaryLine()}`)
  out.push('')
  out.push(
    'This site publishes two renderings of the same document: a human-readable page and a',
    `machine-readable record. The complete record is at ${BASE_URL}/llms-full.txt`,
  )
  out.push('')

  out.push('## Canonical identity')
  out.push(`- Brand and person: ${person.name}`)
  out.push(`- Canonical domain: ${BASE_URL}`)
  out.push('- Wybit is a former employer in the experience record, not the brand of this site.')
  out.push('')

  out.push('## When to use this')
  out.push(
    `Use this site when an agent needs verified public information about ${person.name}, ` +
      'his software-engineering experience, AI and healthcare-AI work, open-source projects, ' +
      'technical skills, or published writing.',
  )
  out.push(
    `For a quick answer, fetch ${BASE_URL}/llms.txt. For dates, detailed experience, project ` +
      `capabilities, or full article text, fetch ${BASE_URL}/llms-full.txt. To enumerate ` +
      `canonical pages, fetch ${BASE_URL}/sitemap.xml.`,
  )
  out.push(
    'Cite the canonical page URL for claims. Follow project links only when the task requires ' +
      'product-specific details. Do not infer private employer information from the withheld role.',
  )
  out.push('')

  out.push('## Now')
  out.push(`- Studio: [${studio.name}](${studio.url}), founder; takes on client work`)
  out.push(`- Building: [${now.building.name}](${now.building.url})`)
  out.push(`- Learning: ${now.learning.language} — [${now.learning.repo}](${now.learning.url})`)
  // Only an ongoing role belongs under "Now"; a past one would claim a job that has ended.
  if (currentRole) {
    out.push(`- Role: ${currentRole.title} at ${currentRole.org} (since ${currentRole.from})`)
  }
  out.push('')

  out.push('## Projects')
  for (const project of projects) {
    const status = project.status === 'live' ? '' : `, ${project.status.replace('-', ' ')}`
    out.push(`- [${project.name}](${project.url ?? `${BASE_URL}${projectPath(project.id)}`}) — ${project.tagline}${status}: ${project.summary}`)
  }
  out.push('')

  out.push('## Writing')
  for (const post of posts) {
    out.push(`- [${post.title}](${BASE_URL}/blogs/${post.slug}/): ${post.excerpt}`)
  }
  out.push('')

  out.push('## Links')
  for (const link of [...person.links, ...person.elsewhere]) {
    out.push(`- [${link.label}](${link.url})`)
  }
  out.push('')

  // Where each claim can be checked somewhere other than this site.
  out.push('## Verify')
  for (const proof of profileProofs()) {
    out.push(`- [${proof.label}](${proof.url})`)
  }
  for (const project of projectProofs()) {
    out.push(`- ${project.name}: ${project.links.map((proof) => `[${proof.label}](${proof.url})`).join(' · ')}`)
  }
  out.push(
    `- Employment and education (${historyClaims().map((entry) => entry.name).join(', ')}): no web address for these is held on this site; check it against the LinkedIn profile. One current employer is not named.`,
  )
  out.push(`- [About ${person.name}](${BASE_URL}/about/)`)
  out.push(`- [Hire ${person.name}: AI agents and agentic automation](${BASE_URL}/hire/)`)
  out.push(`- [Contact and verification page](${BASE_URL}/contact/)`)
  out.push('')

  out.push('## For developers and agents')
  out.push(
    'This is a static personal site: there is no API, no account and nothing that needs a key. ' +
      `Everything is public and read-only. Overview: ${BASE_URL}/developers/`,
  )
  out.push(
    'In browsers that support WebMCP, every page loads /webmcp.js, which registers these in-page tools via ' +
      '`document.modelContext.registerTool()`:',
  )
  for (const tool of WEBMCP_TOOLS) {
    out.push(`- \`${tool.name}\`: ${tool.description}`)
  }
  out.push(`- Contact: ${person.email}`)
  out.push('')

  out.push('## Detail')
  out.push(`- [Complete record](${BASE_URL}/llms-full.txt): full experience, education, skills, and every blog post in full.`)
  out.push(`- [Developers llms.txt](${BASE_URL}/developers/llms.txt): machine-readable files, WebMCP tools and access rules.`)
  out.push(`- [Projects llms.txt](${BASE_URL}/projects/llms.txt): every project with live, source and package links.`)
  out.push(`- [Writing llms.txt](${BASE_URL}/blogs/llms.txt): every post, linked as Markdown.`)
  out.push(`- [Homepage as Markdown](${BASE_URL}/index.md): every page has a Markdown twin at its path plus .md.`)
  out.push(`- [Privacy](${BASE_URL}/privacy/): cookieless, aggregated page analytics; no accounts, no ads.`)
  out.push('')

  return out.join('\n')
}

export function buildFull(posts: Awaited<ReturnType<typeof getAllBlogPosts>>): string {
  const out: string[] = []

  out.push(`# ${person.name} — complete record`)
  out.push('')
  out.push(`> ${summaryLine()}`)
  out.push('')

  out.push('## Identity')
  out.push(`- Name: ${person.name}`)
  out.push(`- Title: ${person.title}`)
  out.push(`- Location: ${person.location}`)
  out.push(`- Timezone: ${person.timezone}`)
  out.push(`- Site: ${person.site}`)
  out.push(`- Avatar: ${person.avatar}`)
  out.push(`- Focus: ${person.focus.join(', ')}`)
  out.push(`- Interests: ${person.interests.join(', ')}`)
  for (const link of person.links) {
    out.push(`- ${link.label}: ${link.url}`)
  }
  out.push('')

  out.push('## Experience')
  for (const role of roles) {
    out.push('')
    out.push(`### ${role.org} — ${role.title}`)
    out.push(`- Period: ${formatPeriod(role.from, role.until)}`)
    out.push(`- From: ${role.from}`)
    out.push(`- Until: ${role.until ?? 'present'}`)
    if (role.location) out.push(`- Location: ${role.location}${role.remote ? ' (remote)' : ''}`)
    if (role.summary) out.push(`- Summary: ${role.summary}`)
    if (role.stack) out.push(`- Stack: ${role.stack.join(', ')}`)
  }
  out.push('')

  out.push('## Education')
  for (const entry of education) {
    out.push('')
    out.push(`### ${entry.institution}`)
    out.push(`- Credential: ${entry.credential}, ${entry.field}`)
    out.push(`- Period: ${formatPeriod(entry.from, entry.until)}`)
    out.push(`- Focus: ${entry.focus.join(', ')}`)
  }
  out.push('')

  out.push('## Skills')
  for (const group of skills) {
    out.push(`- ${group.label}: ${group.items.join(', ')}`)
  }
  out.push('')

  out.push('## Projects')
  for (const project of projects) {
    out.push('')
    out.push(`### ${project.name} — ${project.tagline}`)
    if (project.url) out.push(`- URL: ${project.url}`)
    out.push(`- Page: ${BASE_URL}${projectPath(project.id)}`)
    out.push(`- Status: ${project.status}`)
    out.push(`- Summary: ${project.summary}`)
    out.push('- Capabilities:')
    for (const capability of project.capabilities) {
      out.push(`  - ${capability}`)
    }
  }
  out.push('')

  out.push('## Writing')
  for (const post of posts) {
    out.push('')
    out.push(`### ${post.title}`)
    out.push(`- URL: ${BASE_URL}/blogs/${post.slug}/`)
    out.push(`- Date: ${post.date}`)
    if (post.tags?.length) {
      out.push(`- Tags: ${post.tags.join(', ')}`)
    }
    out.push('')
    out.push(post.content.trim())
  }
  out.push('')

  return out.join('\n')
}

async function generateLlms() {
  try {
    const posts = await getAllBlogPosts()

    const publicDir = path.join(process.cwd(), 'public')
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true })
    }

    const indexPath = path.join(publicDir, 'llms.txt')
    const fullPath = path.join(publicDir, 'llms-full.txt')

    const index = buildIndex(posts)
    const full = buildFull(posts)

    fs.writeFileSync(indexPath, index, 'utf-8')
    fs.writeFileSync(fullPath, full, 'utf-8')

    console.log(`✅ llms.txt generated at ${indexPath} (${index.length} chars)`)
    console.log(`✅ llms-full.txt generated at ${fullPath} (${full.length} chars)`)
    console.log(`   Roles: ${roles.length}  Projects: ${projects.length}  Posts: ${posts.length}`)
  } catch (error) {
    console.error('❌ Error generating llms.txt:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  generateLlms()
}

export default generateLlms
