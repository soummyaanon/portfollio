import type { Metadata } from 'next'
import Link from 'next/link'

import { InfoPage, Prose, Row, Rows, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { availabilityNote } from '@/data/about'
import { person, studio } from '@/data/profile'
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
          The quickest way to reach {person.name} is email: <a className="underline underline-offset-4" href={`mailto:${person.email}`}>{person.email}</a>.
          Client work goes through {studio.name}, the studio he founded. Below the contact details is a list of
          places where what this site says can be checked independently.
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

      <Section id="contact" title="Contact">
        <Rows>
          <Row label="Email" detail={person.email} href={`mailto:${person.email}`} />
          {person.links.map((link) => (
            <Row key={link.url} label={link.label} detail={bare(link.url)} href={link.url} external />
          ))}
          <Row label={studio.name} detail={`${bare(studio.url)}: client work, on request. No published rates.`} href={studio.url} external />
        </Rows>
      </Section>

      <Section id="working-together" title="Working together">
        <Prose>
          <p>{availabilityNote()}</p>
          <p>
            <Link className="underline underline-offset-4" href="/hire/">What he can be hired to build</Link>.
          </p>
        </Prose>
      </Section>

      <Section id="verify" title="Verify">
        <Prose>
          <p>Each claim on this site, and where it can be checked.</p>
        </Prose>
        <div className="mt-[var(--space-group)]">
          <Rows>
            {profileProofs().map((link) => (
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
            This site holds no web address for these organisations, so none is linked here; check them against{' '}
            {person.name}&rsquo;s LinkedIn profile. One current employer is not named on this site at all.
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
