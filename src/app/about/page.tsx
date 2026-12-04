import type { Metadata } from 'next'
import Link from 'next/link'

import { InfoPage, Prose, Row, Rows, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { aboutFaq, aboutLead } from '@/data/about'
import { education, formatPeriod, person, projectPath, projects, roles, studio } from '@/data/profile'
import { getAllBlogPosts } from '@/lib/blogs'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, WEBSITE_ID } from '@/lib/seo'

/**
 * The page that answers "who is Soumyaranjan Panda" in so many words. The homepage is the
 * profile; this is the same person told as prose, every name variant spelled out, with
 * questions a search for the name tends to ask. Everything is derived from profile.ts.
 */

const TITLE = `About ${person.name}`
const DESCRIPTION = `${person.name} (${person.alternateNames.join(', ')}) is an ${person.title} from India and the founder of ${studio.name}. Work history, education, projects, writing and profiles.`

export const metadata: Metadata = {
  title: { absolute: `${TITLE} — ${person.title}` },
  description: DESCRIPTION,
  alternates: { canonical: '/about/', types: { 'text/markdown': '/about.md' } },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    type: 'profile',
    url: '/about/',
    title: TITLE,
    description: DESCRIPTION,
  },
}

function bare(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

export default async function AboutPage() {
  const url = absoluteUrl('/about/')
  const posts = await getAllBlogPosts()
  const faq = aboutFaq()

  return (
    <InfoPage title={TITLE} lead={<p>{aboutLead()}</p>}>
      <JsonLd
        json={graph(
          {
            '@type': 'AboutPage',
            '@id': `${url}#page`,
            url,
            name: TITLE,
            description: DESCRIPTION,
            inLanguage: 'en',
            isPartOf: { '@id': WEBSITE_ID },
            about: { '@id': PERSON_ID },
            mainEntity: { '@id': PERSON_ID },
          },
          {
            '@type': 'FAQPage',
            '@id': `${url}#faq`,
            url,
            isPartOf: { '@id': `${url}#page` },
            about: { '@id': PERSON_ID },
            mainEntity: faq.map((entry) => ({
              '@type': 'Question',
              name: entry.question,
              acceptedAnswer: { '@type': 'Answer', text: entry.answer },
            })),
          },
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about/' },
          ]),
        )}
      />

      <Section id="work" title="Work">
        <Rows>
          <Row label={studio.name} detail={`${studio.role}. Studio for client work and the home of several of the projects below.`} href={studio.url} external />
          {roles.map((role) => (
            <Row
              key={role.id}
              label={role.withheld ? 'Employer not named' : role.org}
              detail={`${role.title} · ${formatPeriod(role.from, role.until)}${role.summary ? ` · ${role.summary}` : ''}`}
            />
          ))}
        </Rows>
      </Section>

      <Section id="education" title="Education">
        <Rows>
          {education.map((entry) => (
            <Row
              key={entry.id}
              label={entry.institution}
              detail={`${entry.credential}, ${entry.field} · ${formatPeriod(entry.from, entry.until)}`}
            />
          ))}
        </Rows>
      </Section>

      <Section id="projects" title="Projects">
        <Rows>
          {projects.map((project) => (
            <Row key={project.id} label={project.name} detail={project.tagline} href={projectPath(project.id)} />
          ))}
        </Rows>
      </Section>

      {posts.length > 0 && (
        <Section id="writing" title="Writing">
          <Rows>
            {posts.map((post) => (
              <Row key={post.slug} label={post.title} detail={post.date} href={`/blogs/${post.slug}/`} />
            ))}
          </Rows>
        </Section>
      )}

      <Section id="profiles" title={`${person.name} elsewhere`}>
        <Rows>
          {[...person.links, ...person.elsewhere].map((link) => (
            <Row key={link.url} label={link.label} detail={bare(link.url)} href={link.url} external />
          ))}
        </Rows>
      </Section>

      <Section id="faq" title="Questions">
        <Prose>
          {faq.map((entry) => (
            <div key={entry.question}>
              <h3 className="font-display text-body text-foreground">{entry.question}</h3>
              <p>{entry.answer}</p>
            </div>
          ))}
          <p>
            More on <Link className="underline underline-offset-4" href="/contact/">how to get in touch and where each claim can be checked</Link>.
          </p>
        </Prose>
      </Section>
    </InfoPage>
  )
}
