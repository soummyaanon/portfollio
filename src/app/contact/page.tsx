import type { Metadata } from 'next'
import Link from 'next/link'

import { InfoPage, Prose, Row, Rows, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { availabilityNote } from '@/data/about'
import { person, roles, studio } from '@/data/profile'
import { historyClaims, profileProofs, projectProofs } from '@/data/verify'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, WEBSITE_ID } from '@/lib/seo'

const TITLE = 'Contact and verification'
const DESCRIPTION = `How to reach ${person.name} (email, GitHub, LinkedIn, X) and where each claim on this site can be checked: public repositories, live products, package pages and profiles.`

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/contact/', types: { 'text/markdown': '/contact.md' } },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    url: '/contact/',
    title: `${TITLE} — ${person.name}`,
    description: DESCRIPTION,
  },
}

function bare(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

export default function ContactPage() {
  const url = absoluteUrl('/contact/')

  return (
    <InfoPage
      title={TITLE}
      lead={
        <p>
          The quickest way to reach me is email: <a className="underline underline-offset-4" href={`mailto:${person.email}`}>{person.email}</a>.
          If it is about work, tell me the process you want automated; client work goes through {studio.name}, the
          studio I founded. And you do not have to take my word for anything here: below the contact details is a
          list of places where you can check what this site says.
        </p>
      }
    >
      <JsonLd
        json={graph(
          {
            '@type': 'ContactPage',
            '@id': `${url}#page`,
            url,
            name: `${TITLE} — ${person.name}`,
            description: DESCRIPTION,
            inLanguage: 'en',
            isPartOf: { '@id': WEBSITE_ID },
            about: { '@id': PERSON_ID },
            mainEntity: { '@id': PERSON_ID },
          },
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: TITLE, path: '/contact/' },
          ]),
        )}
      />

      <Section id="contact" title="Reach me">
        <Rows>
          <Row label="Email" detail={person.email} href={`mailto:${person.email}`} />
          {person.links.map((link) => (
            <Row key={link.url} label={link.label} detail={bare(link.url)} href={link.url} external />
          ))}
          <Row label={studio.name} detail={`${bare(studio.url)}: my studio, for client work. On request; I don’t publish rates.`} href={studio.url} external />
        </Rows>
      </Section>

      <Section id="working-together" title="Working with me">
        <Prose>
          <p>{availabilityNote('first')}</p>
          <p>
            <Link className="underline underline-offset-4" href="/hire/">What you can hire me to build</Link>.
          </p>
        </Prose>
      </Section>

      <Section id="verify" title="Check my claims">
        <Prose>
          <p>Each claim I make on this site, and where you can check it without asking me.</p>
        </Prose>
        <div className="mt-[var(--space-group)]">
          <Rows>
            {profileProofs('first').map((link) => (
              <Row key={link.url} label={link.label} detail={bare(link.url)} href={link.url} external />
            ))}
          </Rows>
        </div>
      </Section>

      <Section id="projects" title="Projects: live, source and package links">
        <Rows>
          {projectProofs().flatMap((project) =>
            project.links.map((link) => (
              <Row key={`${project.id}-${link.url}`} label={`${project.name}: ${link.label}`} detail={bare(link.url)} href={link.url} external />
            )),
          )}
        </Rows>
      </Section>

      <Section id="history" title="Employment and education">
        <Prose>
          <p>
            This site holds no web address for these organisations, so I link none here; check them against my
            LinkedIn profile.{roles.some((role) => role.withheld) ? ' I do not name my current employer on this site at all.' : ''}
          </p>
        </Prose>
        <div className="mt-[var(--space-group)]">
          <Rows>
            {historyClaims().map((entry) => (
              <Row key={entry.name} label={entry.name} detail={entry.claim} />
            ))}
          </Rows>
        </div>
      </Section>
    </InfoPage>
  )
}
