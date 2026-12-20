import { currentRole, education, person, projects, studio } from './profile'

/**
 * The About page's prose, as plain strings so the page, its JSON-LD (FAQPage) and its
 * Markdown twin all state the same facts. Derived from profile.ts; no new claims.
 *
 * Every piece comes in two voices. The page a person reads is written as the owner speaking
 * ("I build…"); the structured data and the Markdown twins keep the third person, because a
 * search engine or a model quoting the site has to be able to say who "I" is. The voices
 * differ in grammar only: a fact stated in one is stated in the other.
 */
export type Voice = 'first' | 'third'

export function list(items: readonly string[], joiner: 'and' | 'or' = 'and'): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} ${joiner} ${items.at(-1)}`
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const featured = projects.filter((project) => project.featured).map((project) => project.name)

export function aboutLead(voice: Voice = 'third'): string {
  if (voice === 'first') {
    return (
      `I’m ${person.name}, an ${person.title} based in India and the founder of ${studio.name}. ` +
      `I work on ${list(person.focus)}, and I build the developer tools I kept wishing I had, such as ${list(featured)}. ` +
      `You may also know me as ${list(person.alternateNames, 'or')}; soumyapanda.dev is my own site.`
    )
  }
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
export function availabilityNote(voice: Voice = 'third'): string {
  const { regions, currencies } = person.availability
  const where = list(regions.map(withArticle))
  if (voice === 'first') {
    return (
      `I work remotely with teams in ${where}. ` +
      `I’m based in India (UTC+5:30), where my morning overlaps the Australian afternoon, my afternoon overlaps the working day in the United Kingdom and Europe, and my evening overlaps the morning on the US East Coast. ` +
      `Client work goes through ${studio.name} and can be invoiced in ${currencies.join(' or ')}.`
    )
  }
  return (
    `${person.givenName} works remotely with teams in ${where}. ` +
    `He is based in India (UTC+5:30), where the morning overlaps the Australian afternoon, the afternoon overlaps the working day in the United Kingdom and Europe, and the evening overlaps the morning on the US East Coast. ` +
    `Client work goes through ${studio.name} and can be invoiced in ${currencies.join(' or ')}.`
  )
}

export interface FaqEntry {
  readonly question: string
  readonly answer: string
}

/**
 * The questions are the ones a search for the name asks, so they name him in both voices;
 * only the answers change.
 */
export function aboutFaq(voice: Voice = 'third'): FaqEntry[] {
  const school = education[0]
  const me = voice === 'first'
  const site = person.site.replace('https://', '')
  const studioSite = studio.url.replace('https://', '')
  const githubUrl = person.links.find((link) => link.label === 'GitHub')?.url.replace('https://', '') ?? ''
  const profiles = list(person.links.map((link) => link.label))

  return [
    {
      question: `Who is ${person.name}?`,
      answer: me
        ? `That’s me: an ${person.title} from India and the founder of ${studio.name} (${studioSite}). I build AI agents, automation and developer tools, and I write about them here at ${site}.`
        : `${person.name} is an ${person.title} from India and the founder of ${studio.name} (${studioSite}). He builds AI agents, automation and developer tools, and writes about them at ${site}.`,
    },
    {
      question: `Is ${person.name} the same person as ${list(person.alternateNames)}?`,
      answer: me
        ? `Yes, all me. ${list(person.alternateNames)} are the shorter and spaced spellings of my name. The GitHub account ${githubUrl} and this site are mine.`
        : `Yes. ${list(person.alternateNames)} are the shorter and spaced spellings of the same name. The GitHub account ${githubUrl} and this site belong to him.`,
    },
    {
      question: `What does ${person.givenName} work on?`,
      answer: me
        ? `${capitalise(list(person.focus))}. ${currentRole ? `By day I’m a ${currentRole.title}` : 'Alongside that'}, I run ${studio.name} for client work, and I maintain open-source projects including ${list(featured)}.`
        : `${capitalise(list(person.focus))}. ${currentRole ? `He is currently a ${currentRole.title}` : 'He is'}, runs ${studio.name} for client work, and maintains open-source projects including ${list(featured)}.`,
    },
    {
      question: `Does ${person.givenName} work with teams outside India?`,
      answer: availabilityNote(voice),
    },
    ...(school
      ? [
          {
            question: `Where did ${person.givenName} study?`,
            answer: me
              ? `I have a ${school.credential} in ${school.field} from ${school.institution}.`
              : `${school.credential} in ${school.field} from ${school.institution}.`,
          },
        ]
      : []),
    {
      question: `How do I contact ${person.name}?`,
      answer: me
        ? `Email me at ${person.email}, or find me on ${profiles}. Client work goes through ${studio.name}.`
        : `Email ${person.email}, or reach him on ${profiles}. Client work goes through ${studio.name}.`,
    },
  ]
}
