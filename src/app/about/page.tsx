import type { Metadata } from 'next'
import Link from 'next/link'

import { InfoPage, Prose, Row, Rows, Section } from '@/components/InfoPage'
import { JsonLd } from '@/components/JsonLd'
import { aboutFaq, aboutLead, list } from '@/data/about'
import { education, formatMonth, formatPeriod, now, person, projectById, projectPath, projects, roleById, roles, studio } from '@/data/profile'
import { getAllBlogPosts } from '@/lib/blogs'
import { absoluteUrl, breadcrumbSchema, graph, OPEN_GRAPH_DEFAULTS, PERSON_ID, WEBSITE_ID } from '@/lib/seo'

/**
 * The page that answers "who is Soumyaranjan Panda" in so many words. The homepage is the
 * profile; this is the same person told as prose, every name variant spelled out, with
 * questions a search for the name tends to ask.
 *
 * It is written as him speaking. The structured data below, and the Markdown twin, state the
 * same facts in the third person (see the note on `Voice` in about.ts).
 *
 * The story section makes no claim the rest of the site does not: the path is the roles and
 * the degree in profile.ts, the reasons are each project's own `why`, and the quoted line is
 * from his post. Each paragraph is left out when the record behind it is missing.
 */

const TITLE = `About ${person.name}`
const DESCRIPTION = `${person.name} (${person.alternateNames.join(', ')}) is an ${person.title} from India and the founder of ${studio.name}. Work history, education, projects and writing.`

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
  // What a person reads, and what the structured data says: the same answers in two voices.
  const faq = aboutFaq('first')
  const faqData = aboutFaq('third')

  const school = education[0]
  const first = roleById('chatsguru')
  const qa = roleById('cloudoplus')
  const healthcare = roleById('wybit')
  const harness = projectById('engineering-os')
  const island = projectById('agent-island')
  const cleaner = projectById('purge')
  const playbook = posts.find((post) => post.slug === 'agentic-automation-playbook')
  const gita = posts.find((post) => post.slug === 'bhagavad-gita-software-engineer')
  const link = 'underline underline-offset-4'

  return (
    <InfoPage title={TITLE} lead={<p>{aboutLead('first')}</p>}>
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
            mainEntity: faqData.map((entry) => ({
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

      <Section id="story" title="In my own words">
        <Prose>
          {school && first && qa && healthcare && (
            <p>
              I studied computer applications at {school.institution}, and joined {first.org} as an {first.title} in{' '}
              {formatMonth(first.from)}, just before I finished. There I shipped AI products, including a platform
              where people composed their own bots. At {qa.org} I built an agent that took over quality assurance work, and at {healthcare.org} I built
              agents for healthcare. Today I build AI automation into the product and the internal processes of the
              company I work for, and I run {studio.name} for client work alongside it.
            </p>
          )}
          {harness && island && cleaner && (
            <p>
              Most of my own projects start as something that annoyed me. I was setting up my coding
              agent from scratch on every new project, so I built{' '}
              <Link className={link} href={projectPath(harness.id)}>{harness.name}</Link>. I was losing time hunting
              through terminal tabs for the agent that was waiting on me, so I turned the MacBook notch into{' '}
              <Link className={link} href={projectPath(island.id)}>{island.name}</Link>. My disk kept filling up with
              things I never put there, so I wrote <Link className={link} href={projectPath(cleaner.id)}>{cleaner.name}</Link>.
            </p>
          )}
          {playbook && (
            <p>
              What I care about most is whether an agent can be trusted when nobody is watching. As I put it in{' '}
              <Link className={link} href={`/blogs/${playbook.slug}/`}>my automation playbook</Link>: an agent that can
              do a task once is a magic trick; an automation you trust to do it a hundred times, unattended, is a
              contract. I build for the contract.
            </p>
          )}
          <p>
            Off the clock, I follow {list(person.interests)}. Right now I’m building{' '}
            <a className={link} href={now.building.url} target="_blank" rel="noopener noreferrer">{now.building.name}</a> and
            learning {now.learning.language}{' '}
            <a className={link} href={now.learning.url} target="_blank" rel="noopener noreferrer">in the open</a>
            {gita ? (
              <>
                , and I once wrote about{' '}
                <Link className={link} href={`/blogs/${gita.slug}/`}>what the Bhagavad Gita has to say to a software engineer</Link>
              </>
            ) : null}
            .
          </p>
        </Prose>
      </Section>

      <Section id="work" title="Where I’ve worked">
        <Rows>
          <Row label={studio.name} detail={`${studio.role}. My studio for client work, and the home of several of the projects below.`} href={studio.url} external />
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

      <Section id="projects" title="What I’ve built">
        <Rows>
          {projects.map((project) => (
            <Row key={project.id} label={project.name} detail={project.tagline} href={projectPath(project.id)} />
          ))}
        </Rows>
      </Section>

      {posts.length > 0 && (
        <Section id="writing" title="What I’ve written">
          <Rows>
            {posts.map((post) => (
              <Row key={post.slug} label={post.title} detail={post.date} href={`/blogs/${post.slug}/`} />
            ))}
          </Rows>
        </Section>
      )}

      <Section id="profiles" title="Where else to find me">
        <Rows>
          {[...person.links, ...person.elsewhere].map((link) => (
            <Row key={link.url} label={link.label} detail={bare(link.url)} href={link.url} external />
          ))}
        </Rows>
      </Section>

      <Section id="faq" title="Questions people ask">
        <Prose>
          {faq.map((entry) => (
            <div key={entry.question}>
              <h3 className="font-display text-body text-foreground">{entry.question}</h3>
              <p>{entry.answer}</p>
            </div>
          ))}
          <p>
            More on <Link className="underline underline-offset-4" href="/contact/">how to reach me and where you can check each claim</Link>.
          </p>
        </Prose>
      </Section>
    </InfoPage>
  )
}
