import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { BenchRails } from '@/components/document/BenchRails'
import { JsonLd } from '@/components/JsonLd'
import { person, projects, studio } from '@/data/profile'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, WEBSITE_ID } from '@/lib/seo'
import { WEBMCP_TOOLS } from '@/lib/webmcp'

const TITLE = 'For developers and agents'
const DESCRIPTION = `What soumyapanda.dev exposes to developers and AI agents: machine-readable indexes, structured data, in-page WebMCP tools, ${person.name}'s open-source projects, and how to get in touch. There is no API and nothing needs a key.`

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/developers/' },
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
  { href: '/sitemap.xml', label: 'sitemap.xml', detail: 'Every canonical page with its last-modified date.' },
  { href: '/robots.txt', label: 'robots.txt', detail: 'All crawlers, AI crawlers included, are allowed everywhere.' },
] as const

const openSource = projects.filter((project) => project.source)

const github = person.links.find((link) => link.label === 'GitHub')

function Section({ id, title, children }: { readonly id: string; readonly title: string; readonly children: React.ReactNode }) {
  return (
    <section id={id} className="mt-[var(--space-section)]">
      <h2 className="field-label tracking-[0.26em] text-muted-foreground">{title}</h2>
      <div className="mt-[var(--space-group)]">{children}</div>
    </section>
  )
}

function Row({ label, detail, href, external }: { readonly label: string; readonly detail: string; readonly href?: string; readonly external?: boolean }) {
  const name = <span className="font-display text-body text-foreground underline-offset-4 group-hover:underline">{label}</span>
  const body = <span className="text-body text-muted-foreground">{detail}</span>
  const className = 'group grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6'

  return (
    <li className="border-b border-border">
      {href ? (
        <a href={href} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {name}
          {body}
        </a>
      ) : (
        <div className={className}>
          <code className="font-mono text-body text-foreground">{label}</code>
          {body}
        </div>
      )}
    </li>
  )
}

export default function DevelopersPage() {
  const url = absoluteUrl('/developers/')

  return (
    <main className="bench measure-page pb-[var(--space-foot)] pt-[clamp(2.5rem,6vw,5rem)]">
      <BenchRails />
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

      <Link
        href="/"
        className="group inline-flex items-center gap-2 text-caption uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
        Home
      </Link>

      <header className="mt-[var(--space-group)] border-b border-border pb-[var(--space-section)]">
        <h1 className="font-display text-display leading-[0.9] tracking-[-0.02em] text-foreground">{TITLE}</h1>
        <p className="mt-[var(--space-group)] max-w-[60ch] text-lead leading-[1.5] text-foreground/85">
          This is the personal site of {person.name} ({person.title}).
          It is a static site: there is no API, no account, no sandbox and nothing that needs a key. Everything
          below is public, read-only and free to use. Please cite the canonical page URL.
        </p>
      </header>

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
          , every page registers these tools with <code className="font-mono">document.modelContext.registerTool()</code>, so an
          agent in the browser can read the site&rsquo;s own data or move around it without scraping. Elsewhere nothing is
          registered and the page behaves normally.
        </p>
        <ul className="mt-[var(--space-group)] border-t border-border">
          {WEBMCP_TOOLS.map((tool) => (
            <Row key={tool.name} label={tool.name} detail={tool.description} />
          ))}
        </ul>
      </Section>

      <Section id="open-source" title="Open source">
        <ul className="border-t border-border">
          {github && <Row label="GitHub profile" detail={github.url.replace('https://', '')} href={github.url} external />}
          {openSource.map((project) => (
            <Row key={project.id} label={project.name} detail={`${project.tagline}. ${project.source?.replace('https://', '')}`} href={project.source} external />
          ))}
        </ul>
      </Section>

      <Section id="contact" title="Contact">
        <ul className="border-t border-border">
          <Row label="Email" detail={person.email} href={`mailto:${person.email}`} />
          {person.links
            .filter((link) => link.label !== 'GitHub')
            .map((link) => (
              <Row key={link.url} label={link.label} detail={link.url.replace('https://', '')} href={link.url} external />
            ))}
          <Row label={studio.name} detail={`${studio.url.replace('https://', '')}: the studio ${person.givenName} founded and takes client work through.`} href={studio.url} external />
        </ul>
      </Section>
    </main>
  )
}
