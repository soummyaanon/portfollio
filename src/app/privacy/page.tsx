import type { Metadata } from 'next'

import { InfoPage, Prose, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { person } from '@/data/profile'
import { PRIVACY_UPDATED, privacySections } from '@/data/privacy'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, WEBSITE_ID } from '@/lib/seo'

const TITLE = 'Privacy'
const DESCRIPTION = `What ${person.name}'s website collects and what it does not: cookieless, aggregated page-view analytics on Vercel, no accounts, no ads, no data sold.`

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/privacy/', types: { 'text/markdown': '/privacy.md' } },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    url: '/privacy/',
    title: `${TITLE} — ${person.name}`,
    description: DESCRIPTION,
  },
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export default function PrivacyPage() {
  const url = absoluteUrl('/privacy/')

  return (
    <InfoPage
      title={TITLE}
      lead={
        <p>
          What this site learns about you when you visit, and what I do with it, in plain words. Last updated{' '}
          {PRIVACY_UPDATED}.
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
            dateModified: PRIVACY_UPDATED,
            isPartOf: { '@id': WEBSITE_ID },
            about: { '@id': PERSON_ID },
          },
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: TITLE, path: '/privacy/' },
          ]),
        )}
      />
      {privacySections('first').map((section) => (
        <Section key={section.heading} id={slug(section.heading)} title={section.heading}>
          <Prose>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </Prose>
        </Section>
      ))}
    </InfoPage>
  )
}
