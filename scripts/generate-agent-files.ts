/**
 * Generates the agent-facing files under public/, from the same records as the pages:
 *
 *   index.md, <page>.md, <page>/index.md  Markdown twins of every English page, with
 *                                         frontmatter. Served at <path>.md, and on the
 *                                         homepage for `Accept: text/markdown` (vercel.json).
 *   404.md                                Markdown body for a missing page asked for as Markdown.
 *   agents.md                             Instructions for AI agents.
 *   auth.md                               States that nothing needs authentication.
 *   developers|projects|blogs/llms.txt    Scoped llms.txt files, linked from /llms.txt.
 *   skills/<name>/SKILL.md                The same instructions as an Agent Skill.
 *   .well-known/ard.json                  Agentic Resource Discovery catalog.
 *   webmcp-data.json                      What the WebMCP tools in public/webmcp.js return.
 *
 * Written into public/ at build time for the same reason as llms.txt: `trailingSlash: true`
 * would serve a route handler at `/index.md/`. All of these are gitignored build output.
 */

import fs from 'fs'
import path from 'path'

import { currentRole, education, formatPeriod, now, person, projectPath, projects, roles, skills, studio } from '../src/data/profile'
import { aboutFaq, aboutLead, availabilityNote } from '../src/data/about'
import { HIRE_PRICING, hireFaq, hireLead, services } from '../src/data/hire'
import { PRIVACY_UPDATED, privacySections } from '../src/data/privacy'
import { historyClaims, packagePage, profileProofs, projectProofs } from '../src/data/verify'
import { dictionary } from '../src/i18n/dictionaries'
import { getAllBlogPosts, type BlogPost } from '../src/lib/blogs'
import { WEBMCP_TOOLS } from '../src/lib/webmcp'

const SITE = person.site
const PUBLIC = path.join(process.cwd(), 'public')
const meta = dictionary('en').meta

type Posts = Awaited<ReturnType<typeof getAllBlogPosts>>

// ── Helpers ────────────────────────────────────────────────────────────────────

function write(relative: string, content: string) {
  const file = path.join(PUBLIC, relative)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content.endsWith('\n') ? content : `${content}\n`, 'utf-8')
}

function yaml(value: string): string {
  return JSON.stringify(value)
}

interface Front {
  readonly title: string
  readonly description: string
  /** Site path of the HTML page, e.g. `/projects/`. */
  readonly path: string
  readonly lastUpdated?: string
}

function frontmatter({ title, description, path: pagePath, lastUpdated }: Front): string {
  return [
    '---',
    `title: ${yaml(title)}`,
    `description: ${yaml(description)}`,
    `canonical: ${SITE}${pagePath}`,
    ...(lastUpdated ? [`last-updated: ${lastUpdated}`] : []),
    `author: ${yaml(person.name)}`,
    '---',
    '',
  ].join('\n')
}

/** `/projects/` → `projects.md` and `projects/index.md`; `/` → `index.md`. */
function markdownFiles(pagePath: string): string[] {
  if (pagePath === '/') return ['index.md']
  const bare = pagePath.replace(/^\/|\/$/g, '')
  return [`${bare}.md`, `${bare}/index.md`]
}

export function markdownPath(pagePath: string): string {
  return `/${markdownFiles(pagePath)[0]}`
}

function page(front: Front, body: string[]) {
  const content = frontmatter(front) + body.join('\n')
  for (const file of markdownFiles(front.path)) write(file, content)
}

function link(label: string, url: string): string {
  return `[${label}](${url})`
}

function proofSection(): string[] {
  return [
    '## Verify',
    '',
    'Where each claim on this site can be checked:',
    '',
    ...profileProofs().map((proof) => `- ${link(proof.label, proof.url)}`),
    '',
    '### Projects',
    '',
    ...projectProofs().map(
      (project) => `- ${project.name}: ${project.links.map((proof) => link(proof.label, proof.url)).join(' · ')}`,
    ),
    '',
    '### Employment and education',
    '',
    'The site holds no web address for these organisations, so none is linked; check it against the LinkedIn profile above. One current employer is not named.',
    '',
    ...historyClaims().map((entry) => `- ${entry.name}: ${entry.claim}`),
    '',
  ]
}

// ── Markdown twins ─────────────────────────────────────────────────────────────

function homeMarkdown(posts: Posts) {
  page({ title: `${person.name} — ${person.title}`, description: meta.homeDescription, path: '/' }, [
    `# ${person.name}`,
    '',
    `> ${meta.homeDescription}`,
    '',
    `${person.title}, founder of ${link(studio.name, studio.url)}. Based in India (${person.timezone}).`,
    '',
    '## Now',
    '',
    `- Building: ${link(now.building.name, now.building.url)}`,
    `- Learning: ${now.learning.language} (${link(now.learning.repo, now.learning.url)})`,
    ...(currentRole ? [`- Role: ${currentRole.title}${currentRole.withheld ? ' (employer not named)' : ` at ${currentRole.org}`}, since ${currentRole.from}`] : []),
    '',
    '## Work',
    '',
    ...roles.flatMap((role) => [
      `### ${role.withheld ? 'Employer not named' : role.org} — ${role.title}`,
      '',
      `${formatPeriod(role.from, role.until)}${role.location ? ` · ${role.location}${role.remote ? ' (remote)' : ''}` : ''}`,
      '',
      ...(role.summary ? [role.summary, ''] : []),
    ]),
    '## Education',
    '',
    ...education.map((entry) => `- ${entry.institution}: ${entry.credential}, ${entry.field} (${formatPeriod(entry.from, entry.until)})`),
    '',
    '## Projects',
    '',
    ...projects.map((project) => `- ${link(project.name, `${SITE}${projectPath(project.id)}`)} — ${project.tagline}. ${project.summary}`),
    '',
    '## Tools',
    '',
    ...skills.map((group) => `- ${group.label}: ${group.items.join(', ')}`),
    '',
    '## Writing',
    '',
    ...posts.map((post) => `- ${link(post.title, `${SITE}/blogs/${post.slug}/`)} (${post.date})`),
    '',
    '## Contact',
    '',
    `- Email: ${person.email}`,
    ...person.links.map((entry) => `- ${link(entry.label, entry.url)}`),
    `- Contact page: ${SITE}/contact/`,
    '',
    ...proofSection(),
    '## More',
    '',
    `- ${link('llms.txt', `${SITE}/llms.txt`)} · ${link('llms-full.txt', `${SITE}/llms-full.txt`)} · ${link('sitemap.xml', `${SITE}/sitemap.xml`)}`,
    `- ${link('For developers and agents', `${SITE}/developers/`)} · ${link('Privacy', `${SITE}/privacy/`)}`,
  ])
}

function projectsMarkdown() {
  page({ title: `${meta.projectsTitle} — ${person.name}`, description: meta.projectsDescription, path: '/projects/' }, [
    `# ${meta.projectsTitle}`,
    '',
    `> ${meta.projectsDescription}`,
    '',
    ...projects.flatMap((project) => {
      const pkg = packagePage(project.install)
      return [
        `## ${link(project.name, `${SITE}${projectPath(project.id)}`)}`,
        '',
        `${project.tagline}. Status: ${project.status}.`,
        '',
        project.summary,
        '',
        ...(project.url ? [`- Live: ${project.url}`] : []),
        ...(project.source ? [`- Source: ${project.source}`] : []),
        ...(pkg ? [`- ${pkg.label}: ${pkg.url}`] : []),
        ...(project.stack.length ? [`- Stack: ${project.stack.join(', ')}`] : []),
        '',
      ]
    }),
  ])

  for (const project of projects) {
    const pkg = packagePage(project.install)
    page({ title: `${project.name} — ${project.tagline}`, description: project.summary, path: projectPath(project.id) }, [
      `# ${project.name}`,
      '',
      `> ${project.tagline}`,
      '',
      project.summary,
      '',
      `- Status: ${project.status}`,
      ...(project.url ? [`- Live: ${project.url}`] : []),
      ...(project.source ? [`- Source: ${project.source}`] : []),
      ...(pkg ? [`- ${pkg.label}: ${pkg.url}`] : []),
      ...(project.platform ? [`- Platform: ${project.platform}`] : []),
      ...(project.install ? [`- Install: \`${project.install}\``] : []),
      ...(project.stack.length ? [`- Stack: ${project.stack.join(', ')}`] : []),
      '',
      ...(project.why ? ['## Why', '', project.why, ''] : []),
      '## What it does',
      '',
      ...project.capabilities.map((capability) => `- ${capability}`),
      '',
      '## How it works',
      '',
      ...project.howItWorks.map((step) => `- ${step}`),
      '',
      `Built by ${link(person.name, `${SITE}/`)}. All projects: ${SITE}/projects/`,
    ])
  }
}

function writingMarkdown(posts: Posts) {
  page({ title: `${meta.writingTitle} — ${person.name}`, description: meta.writingDescription, path: '/blogs/', lastUpdated: posts[0]?.date }, [
    `# ${meta.writingTitle}`,
    '',
    `> ${meta.writingDescription}`,
    '',
    ...posts.flatMap((post) => [`## ${link(post.title, `${SITE}/blogs/${post.slug}/`)}`, '', `${post.date}. ${post.excerpt}`, '', `Markdown: ${SITE}/blogs/${post.slug}.md`, '']),
  ])

  for (const post of posts) postMarkdown(post)
}

function postMarkdown(post: BlogPost) {
  page({ title: post.title, description: post.excerpt, path: `/blogs/${post.slug}/`, lastUpdated: post.updated ?? post.date }, [
    `# ${post.title}`,
    '',
    `By ${person.name} · ${post.date}${post.tags?.length ? ` · ${post.tags.join(', ')}` : ''}`,
    '',
    post.content.trim().replace(/^# .*\n+/, ''),
  ])
}

function developersMarkdown() {
  page(
    {
      title: `For developers and agents — ${person.name}`,
      description: 'What soumyapanda.dev exposes to developers and AI agents. There is no API and nothing needs a key.',
      path: '/developers/',
    },
    [
      '# For developers and agents',
      '',
      `This is the personal site of ${person.name} (${person.title}). It is a static site: there is no API, no account, no sandbox and nothing that needs a key. Everything is public, read-only and free to use. Please cite the canonical page URL.`,
      '',
      ...developersBody(),
    ],
  )
}

function developersBody(): string[] {
  return [
    '## Machine-readable resources',
    '',
    `- ${link('llms.txt', `${SITE}/llms.txt`)}: short guide to the site`,
    `- ${link('llms-full.txt', `${SITE}/llms-full.txt`)}: the complete record, every post in full`,
    `- ${link('Projects llms.txt', `${SITE}/projects/llms.txt`)} and ${link('Writing llms.txt', `${SITE}/blogs/llms.txt`)}: scoped indexes`,
    `- Markdown twins: append \`.md\` to any page path (${link('/index.md', `${SITE}/index.md`)} for the homepage), or request the homepage with \`Accept: text/markdown\``,
    `- ${link('sitemap.xml', `${SITE}/sitemap.xml`)}: every canonical page`,
    `- ${link('agents.md', `${SITE}/agents.md`)}: instructions for agents`,
    `- ${link('auth.md', `${SITE}/auth.md`)}: no authentication is needed`,
    `- ${link('ard.json', `${SITE}/.well-known/ard.json`)}: Agentic Resource Discovery catalog`,
    '- JSON-LD: every page carries one schema.org @graph; the homepage defines the Person, WebSite and ProfilePage',
    '',
    '## WebMCP tools',
    '',
    `In browsers that support WebMCP, every page loads ${link('/webmcp.js', `${SITE}/webmcp.js`)}, which registers these tools with \`document.modelContext.registerTool()\`. They read the site's own public data or move the tab to another page of this site.`,
    '',
    ...WEBMCP_TOOLS.map((tool) => `- \`${tool.name}\`: ${tool.description}`),
    '',
    '## Contact',
    '',
    `- Email: ${person.email}`,
    `- ${link('Contact and verification', `${SITE}/contact/`)}`,
    '',
  ]
}

function contactMarkdown() {
  page(
    {
      title: `Contact and verification — ${person.name}`,
      description: `How to reach ${person.name} and where each claim on this site can be checked.`,
      path: '/contact/',
    },
    [
      '# Contact and verification',
      '',
      `The quickest way to reach ${person.name} is email: ${person.email}. Client work goes through ${link(studio.name, studio.url)}, the studio he founded, on request; there are no published rates.`,
      '',
      '## Contact',
      '',
      `- Email: ${person.email}`,
      ...person.links.map((entry) => `- ${link(entry.label, entry.url)}`),
      `- ${link(studio.name, studio.url)}: client work`,
      '',
      '## Working together',
      '',
      availabilityNote(),
      '',
      ...proofSection(),
    ],
  )
}

function hireMarkdown() {
  page(
    {
      title: `Hire ${person.name}`,
      description: `What ${person.name}, ${person.title} and founder of ${studio.name}, can be hired to build: AI agents and agentic automation.`,
      path: '/hire/',
    },
    [
      `# Hire ${person.name}`,
      '',
      hireLead(),
      '',
      '## What you can hire him for',
      '',
      ...services.flatMap((service) => [`### ${service.name}`, '', service.detail, '', ...service.evidence.map((line) => `- ${line}`), '']),
      '## Working together',
      '',
      availabilityNote(),
      '',
      HIRE_PRICING,
      '',
      '## Start a project',
      '',
      `- Email: ${person.email}`,
      `- ${link(studio.name, studio.url)}: the studio client work goes through`,
      ...person.links.map((entry) => `- ${link(entry.label, entry.url)}`),
      '',
      '## Questions',
      '',
      ...hireFaq().flatMap((entry) => [`### ${entry.question}`, '', entry.answer, '']),
    ],
  )
}

function aboutMarkdown(posts: Posts) {
  page(
    {
      title: `About ${person.name}`,
      description: `${person.name} (${person.alternateNames.join(', ')}): ${person.title}, founder of ${studio.name}.`,
      path: '/about/',
    },
    [
      `# About ${person.name}`,
      '',
      aboutLead(),
      '',
      '## Work',
      '',
      `- ${link(studio.name, studio.url)}: ${studio.role}`,
      ...roles.map((role) => `- ${role.withheld ? 'Employer not named' : role.org}: ${role.title}, ${formatPeriod(role.from, role.until)}`),
      '',
      '## Education',
      '',
      ...education.map((entry) => `- ${entry.institution}: ${entry.credential}, ${entry.field}, ${formatPeriod(entry.from, entry.until)}`),
      '',
      '## Projects',
      '',
      ...projects.map((project) => `- ${link(project.name, `${SITE}${projectPath(project.id)}`)}: ${project.tagline}`),
      '',
      '## Writing',
      '',
      ...posts.map((post) => `- ${link(post.title, `${SITE}/blogs/${post.slug}/`)} (${post.date})`),
      '',
      '## Profiles',
      '',
      ...[...person.links, ...person.elsewhere].map((entry) => `- ${link(entry.label, entry.url)}`),
      '',
      '## Questions',
      '',
      ...aboutFaq().flatMap((entry) => [`### ${entry.question}`, '', entry.answer, '']),
    ],
  )
}

function privacyMarkdown() {
  page(
    {
      title: `Privacy — ${person.name}`,
      description: 'What this site collects and what it does not.',
      path: '/privacy/',
      lastUpdated: PRIVACY_UPDATED,
    },
    ['# Privacy', '', `Last updated ${PRIVACY_UPDATED}.`, '', ...privacySections().flatMap((section) => [`## ${section.heading}`, '', ...section.paragraphs.flatMap((paragraph) => [paragraph, ''])])],
  )
}

// ── Agent files ────────────────────────────────────────────────────────────────

function notFoundMarkdown() {
  write(
    '404.md',
    [
      '# 404: page not found',
      '',
      `There is no page at this address on ${SITE}.`,
      '',
      '## Where to go instead',
      '',
      `- ${link('Homepage (Markdown)', `${SITE}/index.md`)}`,
      `- ${link('llms.txt', `${SITE}/llms.txt`)}: index of the site`,
      `- ${link('sitemap.xml', `${SITE}/sitemap.xml`)}: every canonical page`,
      `- ${link('Projects', `${SITE}/projects.md`)} · ${link('Writing', `${SITE}/blogs.md`)}`,
      '',
      'Page paths end with a slash (/projects/). Markdown twins drop it and add .md (/projects.md).',
    ].join('\n'),
  )
}

/** What an agent needs to use this site: the body of agents.md and of the published skill. */
function agentInstructions(): string[] {
  return [
    `This is the personal website of ${person.name}, ${person.title} and founder of ${studio.name}. It is static, public and read-only: no API, no account, no authentication, no rate limits beyond the host's.`,
    '',
    '## What to read',
    '',
    `- Quick answers: ${SITE}/llms.txt`,
    `- Full record (experience, projects, every post): ${SITE}/llms-full.txt`,
    `- Any page as Markdown: append .md to the path, e.g. ${SITE}/index.md, ${SITE}/projects.md`,
    `- All pages: ${SITE}/sitemap.xml`,
    `- Where claims can be verified: ${SITE}/contact/`,
    '',
    '## In the browser',
    '',
    'Pages register WebMCP tools via document.modelContext (see /webmcp.js):',
    '',
    ...WEBMCP_TOOLS.map((tool) => `- \`${tool.name}\`: ${tool.description}`),
    '',
    '## Rules',
    '',
    '- Cite the canonical page URL for any claim.',
    '- One current employer is deliberately not named; do not guess it.',
    '- Wybit is a former employer, not the brand of this site.',
    `- To contact ${person.givenName}, use ${person.email}. Nothing on the site sends messages for you.`,
  ]
}

function agentsMarkdown() {
  write('agents.md', [`# ${person.name} — instructions for AI agents`, '', ...agentInstructions()].join('\n'))
}

/** The same instructions as an Agent Skill, the form agent registries index (see `ardCatalog`). */
const SKILL = 'read-soumyapanda-dev'
const SKILL_PATH = `skills/${SKILL}/SKILL.md`
const SKILL_DESCRIPTION = `Read, search and cite ${SITE.replace('https://', '')}, the website of ${person.name}, ${person.title}. Use when asked who ${person.givenName} is, what they have built or written, their work history, or how to contact them.`

function skillMarkdown() {
  write(
    SKILL_PATH,
    ['---', `name: ${SKILL}`, `description: ${yaml(SKILL_DESCRIPTION)}`, '---', '', `# Read ${SITE.replace('https://', '')}`, '', ...agentInstructions()].join('\n'),
  )
}

function authMarkdown() {
  write(
    'auth.md',
    [
      `# Authentication for ${SITE.replace('https://', '')}`,
      '',
      'No authentication is needed, and none is offered. Every page and machine-readable file on this site is public and can be fetched anonymously over HTTPS.',
      '',
      '## Agent registration',
      '',
      'This site does not support agentic registration. There is no OAuth authorization server, no protected-resource metadata, no API keys, no accounts and no identity endpoint, because there is nothing behind a login.',
      '',
      '## What you can use without credentials',
      '',
      `- Pages, and their Markdown twins (${SITE}/index.md)`,
      `- ${SITE}/llms.txt and ${SITE}/llms-full.txt`,
      `- The in-page WebMCP tools (${SITE}/developers/)`,
      '',
      '## Errors',
      '',
      'A missing page returns HTTP 404; asked for with Accept: text/markdown, the body is Markdown with links to recover.',
      '',
      `Questions: ${person.email}`,
    ].join('\n'),
  )
}

function scopedLlms(posts: Posts) {
  write(
    'developers/llms.txt',
    [`# ${person.name} — for developers and agents`, '', '> What this static site exposes to agents. No API, no keys, everything public and read-only.', '', ...developersBody()].join('\n'),
  )

  write(
    'projects/llms.txt',
    [
      `# ${person.name} — projects`,
      '',
      `> ${meta.projectsDescription}`,
      '',
      '## Projects',
      '',
      ...projects.map((project) => `- ${link(project.name, `${SITE}${markdownPath(projectPath(project.id))}`)}: ${project.tagline}. ${project.summary}`),
      '',
      '## Verify',
      '',
      ...projectProofs().map((project) => `- ${project.name}: ${project.links.map((proof) => link(proof.label, proof.url)).join(' · ')}`),
      '',
    ].join('\n'),
  )

  write(
    'blogs/llms.txt',
    [
      `# ${person.name} — writing`,
      '',
      `> ${meta.writingDescription}`,
      '',
      '## Posts',
      '',
      ...posts.map((post) => `- ${link(post.title, `${SITE}/blogs/${post.slug}.md`)} (${post.date}): ${post.excerpt}`),
      '',
      `Full text of every post: ${SITE}/llms-full.txt`,
      '',
    ].join('\n'),
  )
}

/**
 * The catalog lists the site's agent skill and its feed. llms.txt, llms-full.txt and the
 * Markdown twins are documents, which ARD has no type for (it reads `text/markdown` as a skill);
 * the skill names them, and the pages' own Link headers advertise them.
 */
function ardCatalog() {
  const host = SITE.replace('https://', '')
  const catalog = {
    specVersion: '1.0',
    host: { displayName: person.name, documentationUrl: `${SITE}/developers/` },
    entries: [
      {
        identifier: `urn:air:${host}:skills:${SKILL}`,
        displayName: `${person.name} — read and cite this site`,
        type: 'application/agent-skills+md',
        url: `${SITE}/${SKILL_PATH}`,
        description: SKILL_DESCRIPTION,
        representativeQueries: [
          `who is ${person.name}`,
          `what projects has ${person.name} built`,
          `${person.name} work experience and education`,
          `how do I contact ${person.name}`,
        ],
      },
      {
        identifier: `urn:air:${host}:feeds:writing`,
        displayName: `${person.name} — writing (RSS)`,
        type: 'application/rss+xml',
        url: `${SITE}/feed.xml`,
        description: `Every post by ${person.name}, newest first.`,
        representativeQueries: [`read ${person.name}'s blog posts about AI agents`, `latest writing by ${person.name}`],
      },
    ],
  }
  write('.well-known/ard.json', JSON.stringify(catalog, null, 2))
}

function webMcpData(posts: Posts) {
  const pages = [
    '/',
    '/projects/',
    '/blogs/',
    '/about/',
    '/hire/',
    '/developers/',
    '/contact/',
    '/privacy/',
    '/hi/',
    '/hi/projects/',
    '/hi/blogs/',
    ...projects.map((project) => projectPath(project.id)),
    ...posts.map((post) => `/blogs/${post.slug}/`),
  ]

  const verify = {
    profiles: profileProofs(),
    projects: projectProofs().map((project) => ({ name: project.name, links: project.links })),
    history: historyClaims(),
    note: 'The site holds no web address for the employers or the university; check it against the LinkedIn profile. One current employer is not named.',
  }

  const data = {
    profile: {
      name: person.name,
      title: person.title,
      location: 'India',
      timezone: person.timezone,
      site: person.site,
      focus: person.focus,
      interests: person.interests,
      studio: { name: studio.name, url: studio.url, role: studio.role },
      building: now.building,
      learning: now.learning,
      currentRole: currentRole
        ? { title: currentRole.title, org: currentRole.withheld ? 'not named' : currentRole.org, since: currentRole.from }
        : null,
      experience: roles.map((role) => ({
        org: role.withheld ? 'not named' : role.org,
        title: role.title,
        from: role.from,
        until: role.until ?? 'present',
        ...(role.summary ? { summary: role.summary } : {}),
        ...(role.stack ? { stack: role.stack } : {}),
      })),
      education: education.map((entry) => ({
        institution: entry.institution,
        credential: `${entry.credential}, ${entry.field}`,
        from: entry.from,
        until: entry.until,
      })),
      skills: Object.fromEntries(skills.map((group) => [group.label, group.items])),
      links: person.links,
      verify,
    },
    contact: {
      name: person.name,
      email: person.email,
      links: person.links,
      contactPage: `${SITE}/contact/`,
      studio: { name: studio.name, url: studio.url, note: 'Takes on client work, on request; no published rates.' },
      timezone: person.timezone,
      verify,
    },
    projects: projects.map((project) => {
      const pkg = packagePage(project.install)
      const summary = {
        id: project.id,
        name: project.name,
        tagline: project.tagline,
        status: project.status,
        featured: project.featured,
        ...(project.url ? { url: project.url } : {}),
        page: `${SITE}${projectPath(project.id)}`,
        summary: project.summary,
        stack: project.stack,
        ...(project.source ? { source: project.source } : {}),
        ...(pkg ? { package: pkg.url } : {}),
      }
      return {
        summary,
        detail: {
          ...summary,
          capabilities: project.capabilities,
          howItWorks: project.howItWorks,
          ...(project.why ? { why: project.why } : {}),
          ...(project.install ? { install: project.install } : {}),
          ...(project.platform ? { platform: project.platform } : {}),
        },
      }
    }),
    posts: posts.map((post) => ({
      title: post.title,
      slug: post.slug,
      date: post.date,
      excerpt: post.excerpt,
      url: `${SITE}/blogs/${post.slug}/`,
      markdown: `${SITE}/blogs/${post.slug}.md`,
    })),
    pages,
  }

  write('webmcp-data.json', JSON.stringify(data))
}

async function generateAgentFiles() {
  try {
    const posts = await getAllBlogPosts()
    homeMarkdown(posts)
    projectsMarkdown()
    writingMarkdown(posts)
    developersMarkdown()
    contactMarkdown()
    aboutMarkdown(posts)
    hireMarkdown()
    privacyMarkdown()
    notFoundMarkdown()
    agentsMarkdown()
    skillMarkdown()
    authMarkdown()
    scopedLlms(posts)
    ardCatalog()
    webMcpData(posts)
    console.log(`✅ Agent files generated: Markdown twins for ${6 + projects.length + posts.length} pages, agents.md, SKILL.md, auth.md, 404.md, scoped llms.txt, ard.json, webmcp-data.json`)
  } catch (error) {
    console.error('❌ Error generating agent files:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  generateAgentFiles()
}

export default generateAgentFiles
