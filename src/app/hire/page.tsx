import type { Metadata } from 'next'
import Link from 'next/link'

import { InfoPage, Prose, Row, Rows, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { availabilityNote } from '@/data/about'
import { hireFaq, hireLead, hirePricing, services, servicesIn } from '@/data/hire'
import { person, projectPath, projects, studio } from '@/data/profile'
import { getAllBlogPosts } from '@/lib/blogs'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, STUDIO_ID, WEBSITE_ID } from '@/lib/seo'

/**
 * The page for someone who wants the work done rather than the story told: what he can be
 * hired to build, the past work behind each line, and how to start. /about answers a search
 * for the name; this answers a search for the job. Everything is derived from hire.ts.
 *
 * It reads as him making the offer. The structured data keeps the third person (see the note
 * on `Voice` in about.ts), and "How I work" says only what his two posts on agents say.
 */

const TITLE = `Hire ${person.name}`
const SERVICE_NAME = 'AI agent development and agentic automation'
const DESCRIPTION = `Hire ${person.name}, an AI application engineer and the founder of ${studio.name}, to build AI agents and agentic automation for your team or organisation. Remote; pricing on request.`

export const metadata: Metadata = {
  title: { absolute: `${TITLE} — ${person.title} for AI Agents & Automation` },
  description: DESCRIPTION,
  alternates: { canonical: '/hire/', types: { 'text/markdown': '/hire.md' } },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    url: '/hire/',
    title: `${TITLE} — ${person.title}`,
    description: DESCRIPTION,
  },
}

function bare(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

export default async function HirePage() {
  const url = absoluteUrl('/hire/')
  // What a person reads, and what the structured data says: the same answers in two voices.
  const faq = hireFaq('first')
  const faqData = hireFaq('third')
  // The writing that shows how he thinks about this work: the posts on agents.
  const posts = (await getAllBlogPosts()).filter((post) => post.tags?.includes('agents'))
  const production = posts.find((post) => post.slug === 'ai-agents-demo-to-production')
  const playbook = posts.find((post) => post.slug === 'agentic-automation-playbook')
  const link = 'underline underline-offset-4'
  const featured = projects.filter((project) => project.featured)

  return (
    <InfoPage title={TITLE} lead={<p>{hireLead('first')}</p>}>
      <JsonLd
        json={graph(
          {
            '@type': 'WebPage',
            '@id': `${url}#page`,
            url,
            name: `${TITLE} — ${person.title}`,
            description: DESCRIPTION,
            inLanguage: 'en',
            isPartOf: { '@id': WEBSITE_ID },
            about: { '@id': PERSON_ID },
            mainEntity: { '@id': `${url}#service` },
          },
          {
            '@type': 'Service',
            '@id': `${url}#service`,
            url,
            name: SERVICE_NAME,
            description: DESCRIPTION,
            serviceType: services.map((service) => service.name),
            // The studio is who a client contracts with; the person is who does the work.
            provider: { '@id': STUDIO_ID },
            areaServed: [...person.availability.regions],
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: SERVICE_NAME,
              itemListElement: services.map((service) => ({
                '@type': 'Offer',
                itemOffered: { '@type': 'Service', name: service.name, description: service.detail },
              })),
            },
          },
          {
            '@type': 'FAQPage',
            '@id': `${url}#faq`,
            url,
            isPartOf: { '@id': `${url}#page` },
            about: { '@id': PERSON_ID },
            mainEntity: faqData.map((entry) => ({
              '@type': 'Question',
              name: entry.question,
              acceptedAnswer: { '@type': 'Answer', text: entry.answer },
            })),
          },
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Hire', path: '/hire/' },
          ]),
        )}
      />

      <Section id="services" title="What you can hire me for">
        <Prose>
          {servicesIn('first').map((service) => (
            <div key={service.id} id={service.id}>
              <h3 className="font-display text-body text-foreground">{service.name}</h3>
              <p>{service.detail}</p>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {service.evidence.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </Prose>
      </Section>

      {production && playbook && (
        <Section id="how-i-work" title="How I work">
          <Prose>
            <p>
              A demo has to work once, for you. A product has to work a thousand times, for strangers, while things
              fail around it. I build for the second one, and I have written down{' '}
              <Link className={link} href={`/blogs/${production.slug}/`}>what breaks between the two</Link>: it is
              rarely the model, and usually the workflows, the APIs and the governance around it.
            </p>
            <p>
              So the work starts with one job and a narrow scope, gives the agent the tools that job needs, checks
              its own result before calling it done, and has an escape hatch: when it cannot finish, it tells you
              instead of quietly making a mess. Those are the plays in{' '}
              <Link className={link} href={`/blogs/${playbook.slug}/`}>my automation playbook</Link>.
            </p>
          </Prose>
        </Section>
      )}

      <Section id="working-together" title="Working with me">
        <Prose>
          <p>{availabilityNote('first')}</p>
          <p>{hirePricing('first')}</p>
        </Prose>
      </Section>

      <Section id="start" title="Start a project">
        <Rows>
          <Row label="Email" detail={person.email} href={`mailto:${person.email}`} />
          <Row label={studio.name} detail={`${bare(studio.url)} · my studio, which client work goes through`} href={studio.url} external />
          {person.links.map((link) => (
            <Row key={link.url} label={link.label} detail={bare(link.url)} href={link.url} external />
          ))}
        </Rows>
      </Section>

      <Section id="projects" title="Things I’ve built">
        <Rows>
          {featured.map((project) => (
            <Row key={project.id} label={project.name} detail={project.tagline} href={projectPath(project.id)} />
          ))}
        </Rows>
      </Section>

      {posts.length > 0 && (
        <Section id="writing" title="How I think about agents">
          <Rows>
            {posts.map((post) => (
              <Row key={post.slug} label={post.title} detail={post.date} href={`/blogs/${post.slug}/`} />
            ))}
          </Rows>
        </Section>
      )}

      <Section id="faq" title="Questions people ask">
        <Prose>
          {faq.map((entry) => (
            <div key={entry.question}>
              <h3 className="font-display text-body text-foreground">{entry.question}</h3>
              <p>{entry.answer}</p>
            </div>
          ))}
          <p>
            More <Link className="underline underline-offset-4" href="/about/">about me</Link>, and{' '}
            <Link className="underline underline-offset-4" href="/contact/">where you can check each claim on this site</Link>.
          </p>
        </Prose>
      </Section>
    </InfoPage>
  )
}
