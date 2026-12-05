import { availabilityNote, list, type FaqEntry } from './about'
import { person, projects, roles, skills, studio, type Role } from './profile'

/**
 * The Hire page's content: what he can be hired to build, and the past work behind each
 * line. Plain strings, so the page, its JSON-LD (Service, FAQPage) and its Markdown twin say
 * the same thing.
 *
 * A service is only listed with evidence, and the evidence is read from profile.ts rather
 * than retyped: a role's own summary, or a project's own tagline. A service nothing in the
 * profile backs up does not belong here.
 */

export interface Service {
  readonly id: string
  readonly name: string
  readonly detail: string
  /** Past work that shows it, one line each. */
  readonly evidence: readonly string[]
}

function role(id: string): Role {
  const found = roles.find((entry) => entry.id === id)
  if (!found) throw new Error(`hire.ts names a role that profile.ts does not have: ${id}`)
  return found
}

/** "At Wybit: Developing agents…", or "In his current role: …" for the employer not named. */
function fromRole(id: string): string {
  const entry = role(id)
  return `${entry.withheld ? 'In his current role' : `At ${entry.org}`}: ${entry.summary ?? entry.title}`
}

function fromProject(id: string): string {
  const found = projects.find((entry) => entry.id === id)
  if (!found) throw new Error(`hire.ts names a project that the project list does not have: ${id}`)
  return `${found.name}: ${found.tagline}.`
}

function skill(id: string): readonly string[] {
  return skills.find((group) => group.id === id)?.items ?? []
}

export const services: readonly Service[] = [
  {
    id: 'agents',
    name: 'AI agents built for your organisation',
    detail:
      'An agent designed around one job your team does by hand today, with the tools and data access that job needs and a human approval step wherever the work calls for one.',
    evidence: [fromRole('wybit'), fromRole('cloudoplus')],
  },
  {
    id: 'automation',
    name: 'Agentic automation of internal processes',
    detail:
      'A process that crosses several systems, such as intake, triage, reporting or quality assurance, turned into automation that runs on a schedule or when something happens.',
    evidence: [fromRole('undisclosed'), fromRole('cloudoplus')],
  },
  {
    id: 'applications',
    name: 'AI application engineering',
    detail: `The product around the model: web applications in ${list(skill('frameworks').slice(0, 3))} and services in ${list(skill('languages').filter((item) => item !== 'JavaScript'))}, on the ${list(skill('ai'))}, with ${list(skill('data'))} behind them.`,
    evidence: [fromRole('chatsguru')],
  },
  {
    id: 'developer-tools',
    name: 'Tooling for coding agents',
    detail: 'Plugins, skills and desktop tools that make coding agents such as Claude Code more useful to an engineering team.',
    evidence: [fromProject('engineering-os'), fromProject('agent-island'), fromProject('god-of-debugger')],
  },
]

export const HIRE_PRICING = 'There are no published rates; pricing is on request and depends on the scope of the work.'

export function hireLead(): string {
  return (
    `${person.name} is an ${person.title} who builds AI agents and agentic automation for teams and organisations. ` +
    `Client work goes through ${studio.name}, the studio he founded. To start, email ${person.email} with the process you want automated.`
  )
}

export function hireFaq(): FaqEntry[] {
  const employers = roles.filter((entry) => !entry.withheld).map((entry) => entry.org)
  const titles = [...new Set(roles.map((entry) => entry.title))]

  return [
    {
      question: `Can I hire ${person.name} to build an AI agent for my company?`,
      answer: `Yes. He builds AI agents and agentic automation for teams and organisations through ${studio.name}, the studio he founded. Email ${person.email} with the process you want automated.`,
    },
    {
      question: `What does ${person.givenName} build for clients?`,
      answer: `${list(services.map((service) => service.name))}.`,
    },
    {
      question: `Is ${person.givenName} an AI application engineer?`,
      answer: `Yes. He has worked as ${list(titles.map((title) => (/^[AEIOU]/.test(title) ? `an ${title}` : `a ${title}`)))} at ${list(employers)}, and builds complete AI applications with ${list([...skill('languages'), ...skill('frameworks').slice(0, 3)])} on the ${list(skill('ai'))}.`,
    },
    {
      question: `Does ${person.givenName} work with teams outside India?`,
      answer: availabilityNote(),
    },
    {
      question: 'How much does it cost?',
      answer: HIRE_PRICING,
    },
    {
      question: `What is ${studio.name}?`,
      answer: `${studio.name} (${studio.url.replace('https://', '')}) is the studio ${person.name} founded. Client work in AI agents and automation goes through it, and it is the home of several of his open-source projects.`,
    },
  ]
}
