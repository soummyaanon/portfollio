/**
 * JSON-LD builders, all derived from `src/data/profile.ts`.
 *
 * Entities are given stable `@id` values and reference each other by `@id` rather than
 * repeating themselves, so a crawler resolves one graph instead of several disconnected
 * copies of the same person. Only the homepage emits `Person` and `WebSite`; other routes
 * reference them.
 */

import { education, person, projectPath, projects, roles, skills, studio } from '@/data/profile'
import { DEFAULT_LOCALE, LOCALES, localizePath, OG_LOCALES, type Locale } from '@/i18n/config'

import type { Metadata } from 'next'

export const SITE_URL = person.site

/** `trailingSlash: true` in next.config.ts, so internal URLs must end in a slash. */
export function absoluteUrl(path = '/'): string {
  const normalised = path.startsWith('/') ? path : `/${path}`
  const withSlash = normalised.endsWith('/') ? normalised : `${normalised}/`
  return `${SITE_URL}${withSlash === '//' ? '/' : withSlash}`
}

/**
 * Open Graph fields every route needs. Next merges `metadata` shallowly, so a page that
 * sets `openGraph` at all replaces the layout's object wholesale — the homepage, /blogs and
 * /projects were shipping no og:image, og:type or og:site_name, and link previews on
 * LinkedIn, Slack and the like rendered without a card. Spread this into every
 * `openGraph` instead of relying on inheritance.
 */
export const OPEN_GRAPH_DEFAULTS = {
  type: 'website',
  siteName: person.name,
  locale: 'en_US',
  images: [
    {
      url: '/og.png?v=3',
      width: 1200,
      height: 630,
      alt: `${person.name} — ${person.title}`,
    },
  ],
} satisfies Metadata['openGraph']

/**
 * The Open Graph locale fields for a page in `locale`, naming the other languages it is
 * also published in. Spread after `OPEN_GRAPH_DEFAULTS`.
 */
export function openGraphLocale(locale: Locale) {
  return {
    locale: OG_LOCALES[locale],
    alternateLocale: LOCALES.filter((other) => other !== locale).map((other) => OG_LOCALES[other]),
  } satisfies Metadata['openGraph']
}

/**
 * A `YYYY-MM-DD` date as a full ISO 8601 date-time, midnight in the owner's time zone.
 * Google's structured-data validator rejects a bare date for `dateModified` on a
 * ProfilePage ("Invalid datetime value") and asks for a time zone on articles. India has
 * no daylight saving, so `person.timezone` (Asia/Kolkata) is always +05:30.
 */
export function isoDateTime(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00+05:30` : date
}

/**
 * The terms the site is about, in one list: the homepage's meta keywords, the WebSite's
 * `keywords` and (with interests and per-role stacks) the Person's `knowsAbout` all come
 * from the same profile records, so a product name cannot appear in one and not the others.
 */
export function siteKeywords(): string[] {
  return unique([
    person.name,
    ...person.alternateNames,
    person.title,
    ...person.focus,
    ...skills.flatMap((group) => [...group.items]),
    // A withheld employer contributes no keyword — "Undisclosed" is not a topic.
    ...roles.filter((role) => !role.withheld).map((role) => role.org),
    studio.name,
  ])
}

export const PERSON_ID = `${SITE_URL}/#person`
export const WEBSITE_ID = `${SITE_URL}/#website`

type JsonLd = Record<string, unknown>

function unique(values: readonly string[]): string[] {
  return values.filter((value, index, all) => all.indexOf(value) === index)
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/**
 * Employers and schools get their own `@id` so every reference to them across the graph
 * resolves to one node. An answer engine asked "where does he work" should find a single
 * organisation with a name, not three inline copies it has to guess are the same company.
 */
export function organisationId(name: string): string {
  return `${SITE_URL}/#org-${slug(name)}`
}

/** The roles whose employer is actually named, which are the only ones the graph can link. */
function named(all: typeof roles): typeof roles {
  return all.filter((role) => !role.withheld)
}

export function organisationSchemas(): JsonLd[] {
  // A withheld employer gets no node. The alternative is asserting an Organization called
  // "Undisclosed" into the graph, which is a claim about a company that does not exist —
  // structured data is read by machines that cannot tell a placeholder from a name.
  const employers = unique(named(roles).map((role) => role.org)).map((name) => ({
    '@type': 'Organization',
    '@id': organisationId(name),
    name,
  }))

  const schools = education.map((entry) => ({
    '@type': 'EducationalOrganization',
    '@id': organisationId(entry.institution),
    name: entry.institution,
  }))

  // The owner's own studio. It points at the Person as founder, so "who runs Bixai" and
  // "what does Soumyaranjan do" resolve to the same two nodes.
  const ownStudio = {
    '@type': 'Organization',
    '@id': STUDIO_ID,
    name: studio.name,
    url: studio.url,
    founder: { '@id': PERSON_ID },
    // Where the studio takes clients from. Schema.org has no such property on Person, so
    // the claim sits on the Organization that client work actually goes through.
    areaServed: [...person.availability.regions],
    // Client work goes through the studio and enquiries reach its founder by email. No
    // address: the site's data has none for the studio, and one is not made up here.
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'client work enquiries',
      areaServed: [...person.availability.regions],
      email: person.email,
      url: absoluteUrl('/contact/'),
    },
  }

  // The studio first: it is the one Organization on the page the owner speaks for.
  return [ownStudio, ...employers, ...schools]
}

export const STUDIO_ID = `${SITE_URL}/#studio`

/** Projects served from the studio's domain are the studio's releases. */
function fromStudio(url: string): boolean {
  const studioHost = new URL(studio.url).host
  const host = new URL(url).host
  return host === studioHost || host.endsWith(`.${studioHost}`)
}

/**
 * Employment history as `OrganizationRole` nodes, which is the only shape in schema.org
 * that carries a role *and* its dates. Plain `worksFor: Organization` loses the timeline,
 * and the timeline is most of what anyone — person or model — wants from a CV.
 */
function employmentSchema(): JsonLd[] {
  return roles.map((role) => ({
    '@type': 'OrganizationRole',
    roleName: role.title,
    startDate: role.from,
    ...(role.until ? { endDate: role.until } : {}),
    ...(role.summary ? { description: role.summary } : {}),
    // The role, its dates and its description still stand; only the employer link drops. The
    // timeline is the part anyone actually wants from a CV, and it survives intact.
    ...(role.withheld ? {} : { worksFor: { '@id': organisationId(role.org) } }),
  }))
}

export function personSchema(description: string): JsonLd {
  const current = named(roles).filter((role) => role.until === null)

  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: person.name,
    alternateName: [...person.alternateNames],
    givenName: person.givenName,
    familyName: person.familyName,
    jobTitle: [person.title, `Founder of ${studio.name}`],
    // The same sentence the page leads with. Answer engines quote `description` verbatim
    // far more often than they synthesise one, so it is worth it being the good sentence.
    description,
    url: absoluteUrl('/'),
    mainEntityOfPage: { '@id': PROFILE_PAGE_ID },
    // Not absoluteUrl(): that appends the trailing slash every *page* URL here needs, and a
    // file is not a page — it would emit /avatar.jpg/ and resolve to nothing.
    image: `${SITE_URL}${person.avatar}`,
    sameAs: [...person.links, ...person.elsewhere].map((link) => link.url),
    email: `mailto:${person.email}`,
    address: {
      '@type': 'PostalAddress',
      // ISO 3166 code, not the display name: the page says "Bharat", which a parser
      // reading `addressCountry` would not resolve to a country.
      addressCountry: 'IN',
    },
    hasOccupation: {
      '@type': 'Occupation',
      name: person.title,
      // O*NET-SOC code for Software Developers — a stable identifier for the job itself,
      // rather than a job title string that every site spells differently.
      occupationalCategory: '15-1252.00',
      skills: unique(skills.flatMap((group) => [...group.items])),
    },
    knowsAbout: unique([
      ...person.focus,
      ...person.interests,
      ...skills.flatMap((group) => [...group.items]),
      ...roles.flatMap((role) => [...(role.stack ?? [])]),
    ]),
    hasCredential: education.map((entry) => ({
      '@type': 'EducationalOccupationalCredential',
      name: `${entry.credential}, ${entry.field}`,
      credentialCategory: 'degree',
      recognizedBy: { '@id': organisationId(entry.institution) },
    })),
    // The current employer, and the studio the owner founded and runs alongside it.
    worksFor: [...current.map((role) => ({ '@id': organisationId(role.org) })), { '@id': STUDIO_ID }],
    hasOccupationalExperience: employmentSchema(),
    alumniOf: education.map((entry) => ({ '@id': organisationId(entry.institution) })),
  }
}

/**
 * The Person again, cut down to what identifies them, for a page that is about the owner but
 * is not the English homepage. Google's ProfilePage check resolves `mainEntity` within the
 * page it is on: a bare `@id` pointing at a node defined on another URL is reported as
 * "Invalid object type for field 'mainEntity'". Same `@id`, so it is still one entity.
 */
export function personReferenceSchema(): JsonLd {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: person.name,
    alternateName: [...person.alternateNames],
    url: absoluteUrl('/'),
    image: `${SITE_URL}${person.avatar}`,
    sameAs: [...person.links, ...person.elsewhere].map((link) => link.url),
  }
}

export const PROFILE_PAGE_ID = `${SITE_URL}/#profilepage`

/**
 * The homepage is a profile page, and saying so explicitly is the single clearest signal
 * available: `mainEntity` names exactly which entity on the page the page is *about*, so a
 * crawler never has to infer it from a graph of a person, a site, and eight projects.
 */
export function profilePageSchema({
  description,
  dateModified,
  locale = DEFAULT_LOCALE,
  title = person.title,
}: {
  readonly description: string
  readonly dateModified: string
  readonly locale?: Locale
  /** The job title as the page in `locale` prints it. */
  readonly title?: string
}): JsonLd {
  // A translation is its own page with its own node; it describes the same person, so
  // `mainEntity` still points at the one Person the English homepage defines.
  const english = locale === DEFAULT_LOCALE
  const url = absoluteUrl(localizePath('/', locale))

  return {
    '@type': 'ProfilePage',
    '@id': english ? PROFILE_PAGE_ID : `${url}#profilepage`,
    url,
    name: `${person.name} — ${title}`,
    description,
    inLanguage: locale,
    ...(english ? {} : { translationOfWork: { '@id': PROFILE_PAGE_ID } }),
    dateModified: isoDateTime(dateModified),
    isPartOf: { '@id': WEBSITE_ID },
    mainEntity: { '@id': PERSON_ID },
    about: { '@id': PERSON_ID },
  }
}

/**
 * An explicit inventory of what a page lists. Retrieval systems match a query like "his
 * open source projects" against a named list far more readily than against eight sibling
 * nodes that merely happen to share a page.
 */
export function itemListSchema(
  id: string,
  name: string,
  items: readonly { readonly name: string; readonly url: string }[],
): JsonLd {
  return {
    '@type': 'ItemList',
    '@id': id,
    name,
    numberOfItems: items.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url,
    })),
  }
}

/** A page whose purpose is to list things — /blogs and /projects. */
export function collectionPageSchema({
  path,
  name,
  description,
  listId,
  locale = DEFAULT_LOCALE,
}: {
  /** The language-neutral path, e.g. `/projects/`; the locale prefix is added here. */
  readonly path: string
  readonly name: string
  readonly description: string
  readonly listId: string
  readonly locale?: Locale
}): JsonLd {
  const url = absoluteUrl(localizePath(path, locale))

  return {
    '@type': 'CollectionPage',
    '@id': `${url}#page`,
    url,
    name,
    description,
    inLanguage: locale,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': PERSON_ID },
    mainEntity: { '@id': listId },
  }
}

export function websiteSchema(description: string): JsonLd {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: absoluteUrl('/'),
    // The site name a search result prints above the title. Google asks for the short, plain
    // name here and reads `alternateName` for the other ways it is written.
    name: person.name,
    alternateName: [...person.alternateNames, new URL(SITE_URL).host],
    description,
    inLanguage: 'en',
    keywords: siteKeywords().join(', '),
    publisher: { '@id': PERSON_ID },
    author: { '@id': PERSON_ID },
  }
}

/** Projects are shipped web apps, so `WebApplication` rather than `CreativeWork`. */
export function projectSchema(project: (typeof projects)[number]): JsonLd {
  // A Mac app or a CLI is not a WebApplication; only claim "runs in a browser" when it does.
  const platform = project.platform ?? 'Web'

  return {
    '@type': platform === 'Web' ? 'WebApplication' : 'SoftwareApplication',
    '@id': `${absoluteUrl('/projects/')}#${project.id}`,
    name: project.name,
    description: project.summary,
    url: project.url ?? absoluteUrl(projectPath(project.id)),
    applicationCategory: 'DeveloperApplication',
    operatingSystem: platform,
    featureList: [...project.capabilities],
    author: { '@id': PERSON_ID },
    ...(project.url && fromStudio(project.url) ? { publisher: { '@id': STUDIO_ID } } : {}),
    ...(project.stack.length ? { keywords: project.stack.join(', ') } : {}),
    ...(project.source ? { sameAs: [project.source] } : {}),
    ...(project.image ? { image: `${SITE_URL}${project.image}` } : {}),
  }
}

/**
 * A project's own page. The project node keeps the `@id` it has always had on /projects/, so
 * this page and the index describe one entity rather than two.
 */
export function projectPageSchema(project: (typeof projects)[number]): JsonLd {
  const url = absoluteUrl(projectPath(project.id))

  return {
    '@type': 'WebPage',
    '@id': `${url}#page`,
    url,
    name: `${project.name} — ${project.tagline}`,
    description: project.summary,
    inLanguage: DEFAULT_LOCALE,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': PERSON_ID },
    mainEntity: { '@id': `${absoluteUrl('/projects/')}#${project.id}` },
    ...(project.image ? { primaryImageOfPage: `${SITE_URL}${project.image}` } : {}),
  }
}

export interface BlogPostingInput {
  readonly title: string
  readonly excerpt: string
  readonly date: string
  readonly updated?: string
  readonly slug: string
  readonly tags?: readonly string[]
  readonly wordCount?: number
}

export function blogPostingSchema(post: BlogPostingInput): JsonLd {
  const url = absoluteUrl(`/blogs/${post.slug}/`)

  return {
    '@type': 'BlogPosting',
    '@id': `${url}#post`,
    headline: post.title,
    description: post.excerpt,
    datePublished: isoDateTime(post.date),
    dateModified: isoDateTime(post.updated ?? post.date),
    url,
    mainEntityOfPage: url,
    // The card drawn for the post at build time (blogs/[slug]/og.png). Google asks for an
    // image on an article before it will show one beside the result.
    image: `${url}og.png`,
    author: { '@id': PERSON_ID },
    publisher: { '@id': PERSON_ID },
    isPartOf: { '@id': WEBSITE_ID },
    inLanguage: 'en',
    isAccessibleForFree: true,
    about: { '@id': PERSON_ID },
    ...(post.tags?.length ? { keywords: [...post.tags] } : {}),
    ...(post.wordCount ? { wordCount: post.wordCount } : {}),
  }
}

export interface Crumb {
  readonly name: string
  readonly path: string
}

/**
 * Per-route breadcrumbs. Replaces the single hardcoded Home→Blog trail that was
 * previously emitted on every page including routes that are not under /blogs.
 */
export function breadcrumbSchema(crumbs: readonly Crumb[]): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  }
}

/**
 * Wraps entities into one `@graph` document. One script tag per page, one graph,
 * cross-referenced by `@id`.
 */
export function graph(...entities: JsonLd[]): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': entities,
  })
}
