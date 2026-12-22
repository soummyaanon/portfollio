import type { Metadata } from 'next'
import { InfoPage, Row, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { person, projects, studio } from '@/data/profile'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, WEBSITE_ID } from '@/lib/seo'
import { WEBMCP_TOOLS } from '@/lib/webmcp'

const TITLE = 'For developers and agents'
// Kept under 160 characters: a search result cuts a description off there, and this one ran to 231.
const DESCRIPTION = 'What soumyapanda.dev exposes to developers and AI agents: llms.txt, Markdown pages, structured data and in-page WebMCP tools. No API, and nothing needs a key.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/developers/', types: { 'text/markdown': '/developers.md' } },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    url: '/developers/',
    title: `${TITLE} — ${person.name}`,
    description: DESCRIPTION,
  },
}

/** Static files under public/. Plain anchors: these are not routes the client router can render. */
const RESOURCES = [
  { href: '/llms.txt', label: 'llms.txt', detail: 'Short agent-readable guide to the site: who, what, and where the detail lives.' },
  { href: '/llms-full.txt', label: 'llms-full.txt', detail: 'The complete record: experience, education, skills, projects and every post in full.' },
  { href: '/developers/llms.txt', label: 'developers/llms.txt', detail: 'This page as a scoped llms.txt: machine-readable files, WebMCP tools and access rules.' },
  { href: '/projects/llms.txt', label: 'projects/llms.txt', detail: 'Scoped llms.txt for the projects, with live, source and package links.' },
  { href: '/blogs/llms.txt', label: 'blogs/llms.txt', detail: 'Scoped llms.txt for the writing, linking each post as Markdown.' },
  { href: '/index.md', label: 'Markdown pages', detail: 'Every page has a Markdown twin: append .md to its path (/index.md for the homepage), or request it with Accept: text/markdown.' },
  { href: '/agents.md', label: 'agents.md', detail: 'Instructions for AI agents: what the site is, what to read, and how to cite it.' },
  { href: '/skills/read-soumyapanda-dev/SKILL.md', label: 'SKILL.md', detail: 'The same instructions as an Agent Skill, ready to install in an agent that takes them.' },
  { href: '/auth.md', label: 'auth.md', detail: 'No authentication: every resource is public and anonymous, and there is no agent registration.' },
  { href: '/.well-known/ard.json', label: 'ard.json', detail: 'Agentic Resource Discovery catalog, listing the skill and the feed for agent registries.' },
  { href: '/sitemap.xml', label: 'sitemap.xml', detail: 'Every canonical page with its last-modified date.' },
  { href: '/robots.txt', label: 'robots.txt', detail: 'All crawlers, AI crawlers included, are allowed everywhere.' },
] as const

const openSource = projects.filter((project) => project.source)

const github = person.links.find((link) => link.label === 'GitHub')

export default function DevelopersPage() {
  const url = absoluteUrl('/developers/')

  return (
    <InfoPage
      title={TITLE}
      lead={
        <p>
          This is my personal site; I&rsquo;m {person.name}, an {person.title}. I built it to be read by agents as
          easily as by people, so every page has a machine-readable twin. It is a static site: there is no API, no
          account, no sandbox and nothing that needs a key. Everything below is public, read-only and free to use.
          If you quote it, please cite the canonical page URL.
        </p>
      }
    >
      <JsonLd
        json={graph(
          {
            '@type': 'WebPage',
            '@id': `${url}#page`,
            url,
            name: `${TITLE} — ${person.name}`,
            description: DESCRIPTION,
            inLanguage: 'en',
            isPartOf: { '@id': WEBSITE_ID },
            about: { '@id': PERSON_ID },
          },
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: TITLE, path: '/developers/' },
          ]),
        )}
      />

      <Section id="resources" title="Machine-readable resources">
        <ul className="border-t border-border">
          {RESOURCES.map((resource) => (
            <Row key={resource.href} label={resource.label} detail={resource.detail} href={resource.href} />
          ))}
          <Row
            label="JSON-LD"
            detail="Every page carries one schema.org @graph. The homepage defines the Person, WebSite and ProfilePage, plus the projects and posts; other pages reference them by @id."
          />
          <Row label="Open Graph" detail="Each page, project and post has its own 1200×630 og.png preview image." />
        </ul>
      </Section>

      <Section id="webmcp" title="WebMCP tools">
        <p className="max-w-[60ch] text-body leading-[1.6] text-foreground/85">
          In browsers that support{' '}
          <a href="https://github.com/webmachinelearning/webmcp" className="underline underline-offset-4" target="_blank" rel="noopener noreferrer">
            WebMCP
          </a>
          , every page I serve registers these tools with <code className="font-mono">document.modelContext.registerTool()</code>, so an
          agent in the browser can read the site&rsquo;s own data or move around it without scraping. Elsewhere nothing is
          registered and the page behaves normally.
        </p>
        <ul className="mt-[var(--space-group)] border-t border-border">
          {WEBMCP_TOOLS.map((tool) => (
            <Row key={tool.name} label={tool.name} detail={tool.description} />
          ))}
        </ul>
      </Section>

      <Section id="open-source" title="My open source">
        <ul className="border-t border-border">
          {github && <Row label="GitHub profile" detail={github.url.replace('https://', '')} href={github.url} external />}
          {openSource.map((project) => (
            <Row key={project.id} label={project.name} detail={`${project.tagline}. ${project.source?.replace('https://', '')}`} href={project.source} external />
          ))}
        </ul>
      </Section>

      <Section id="contact" title="Reach me">
        <ul className="border-t border-border">
          <Row label="Email" detail={person.email} href={`mailto:${person.email}`} />
          {person.links
            .filter((link) => link.label !== 'GitHub')
            .map((link) => (
              <Row key={link.url} label={link.label} detail={link.url.replace('https://', '')} href={link.url} external />
            ))}
          <Row label={studio.name} detail={`${studio.url.replace('https://', '')}: the studio I founded and take client work through.`} href={studio.url} external />
          <Row label="Contact page" detail="Every way to reach me, and where you can check each claim on this site." href="/contact/" />
          <Row label="Privacy" detail="What I collect when you visit (aggregate page analytics) and what I do not." href="/privacy/" />
        </ul>
      </Section>
    </InfoPage>
  )
}
