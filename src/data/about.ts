import { currentRole, education, person, projects, studio } from './profile'

/**
 * The About page's prose, as plain strings so the page, its JSON-LD (FAQPage) and its
 * Markdown twin all say exactly the same thing. Derived from profile.ts; no new claims.
 */

export function list(items: readonly string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const featured = projects.filter((project) => project.featured).map((project) => project.name)

export function aboutLead(): string {
  return (
    `${person.name} is an ${person.title} based in India and the founder of ${studio.name}. ` +
    `He works on ${list(person.focus)}, and builds developer tools and products such as ${list(featured)}. ` +
    `He also goes by ${list(person.alternateNames)}; soumyapanda.dev is his own site.`
  )
}

/** "the United States", but "Australia": only the names that read wrong without an article. */
function withArticle(region: string): string {
  return region.startsWith('United ') ? `the ${region}` : region
}

/**
 * Who he works with and when he is awake for them. One paragraph, shared by the About FAQ,
 * the Contact page and both Markdown twins.
 *
 * The overlap is arithmetic, not a promise of hours: India is UTC+5:30 all year, so its
 * morning is the Australian afternoon, its afternoon is the British and European morning, and
 * its evening is the morning on the US East Coast.
 */
export function availabilityNote(): string {
  const { regions, currencies } = person.availability
  return (
    `${person.givenName} works remotely with teams in ${list(regions.map(withArticle))}. ` +
    `He is based in India (UTC+5:30), where the morning overlaps the Australian afternoon, the afternoon overlaps the working day in the United Kingdom and Europe, and the evening overlaps the morning on the US East Coast. ` +
    `Client work goes through ${studio.name} and can be invoiced in ${currencies.join(' or ')}.`
  )
}

export interface FaqEntry {
  readonly question: string
  readonly answer: string
}

export function aboutFaq(): FaqEntry[] {
  const school = education[0]
  return [
    {
      question: `Who is ${person.name}?`,
      answer: `${person.name} is an ${person.title} from India and the founder of ${studio.name} (${studio.url.replace('https://', '')}). He builds AI agents, automation and developer tools, and writes about them at ${person.site.replace('https://', '')}.`,
    },
    {
      question: `Is ${person.name} the same person as ${list(person.alternateNames)}?`,
      answer: `Yes. ${list(person.alternateNames)} are the shorter and spaced spellings of the same name. The GitHub account ${person.links.find((link) => link.label === 'GitHub')?.url.replace('https://', '') ?? ''} and this site belong to him.`,
    },
    {
      question: `What does ${person.givenName} work on?`,
      answer: `${capitalise(list(person.focus))}. ${currentRole ? `He is currently a ${currentRole.title}` : 'He is'}, runs ${studio.name} for client work, and maintains open-source projects including ${list(featured)}.`,
    },
    {
      question: `Does ${person.givenName} work with teams outside India?`,
      answer: availabilityNote(),
    },
    ...(school
      ? [
          {
            question: `Where did ${person.givenName} study?`,
            answer: `${school.credential} in ${school.field} from ${school.institution}.`,
          },
        ]
      : []),
    {
      question: `How do I contact ${person.name}?`,
      answer: `Email ${person.email}, or reach him on ${list(person.links.map((link) => link.label))}. Client work goes through ${studio.name}.`,
    },
  ]
}
