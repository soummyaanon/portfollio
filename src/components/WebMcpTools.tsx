'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { education, person, projectPath, projects, roles, skills, studio, now, currentRole } from '@/data/profile'
import { webMcpToolInfo } from '@/lib/webmcp'
import type { ModelContext, WebMcpTool, WebMcpToolResult } from '@/types/webmcp'

/** What the layout hands down about the writing; the posts themselves are read from disk at build time. */
export interface WebMcpPost {
  readonly title: string
  readonly slug: string
  readonly date: string
  readonly excerpt: string
}

/** The homepage sections `navigate_to_section` can scroll to. Each is a `<section id>` in the human view. */
const SECTIONS = ['work', 'github', 'education', 'projects', 'tools', 'writing'] as const

function text(value: unknown): WebMcpToolResult {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }
}

function failure(message: string): WebMcpToolResult {
  return { content: [{ type: 'text', text: message }], isError: true }
}

function absolute(path: string): string {
  return `${person.site}${path}`
}

/** The API lives on `document` per the explainer; `navigator` is a fallback for early builds. */
function modelContext(): ModelContext | undefined {
  if (typeof document !== 'undefined' && document.modelContext) return document.modelContext
  if (typeof navigator !== 'undefined' && navigator.modelContext) return navigator.modelContext
  return undefined
}

function projectSummary(project: (typeof projects)[number]) {
  return {
    id: project.id,
    name: project.name,
    tagline: project.tagline,
    status: project.status,
    featured: project.featured,
    url: project.url,
    page: absolute(projectPath(project.id)),
    summary: project.summary,
    stack: project.stack,
    ...(project.source ? { source: project.source } : {}),
  }
}

function buildTools(posts: readonly WebMcpPost[], go: (path: string) => void, pathname: string): WebMcpTool[] {
  const pages = [
    '/',
    '/projects/',
    '/blogs/',
    '/developers/',
    '/hi/',
    '/hi/projects/',
    '/hi/blogs/',
    ...projects.map((project) => projectPath(project.id)),
    ...posts.map((post) => `/blogs/${post.slug}/`),
  ]

  return [
    {
      ...webMcpToolInfo('get_profile'),
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: () =>
        text({
          name: person.name,
          title: person.title,
          location: person.location,
          timezone: person.timezone,
          site: person.site,
          focus: person.focus,
          interests: person.interests,
          studio: { name: studio.name, url: studio.url, role: studio.role },
          building: now.building,
          learning: now.learning,
          currentRole: currentRole ? { title: currentRole.title, org: currentRole.org, since: currentRole.from } : null,
          experience: roles.map((role) => ({
            org: role.org,
            title: role.title,
            from: role.from,
            until: role.until ?? 'present',
            ...(role.summary ? { summary: role.summary } : {}),
            ...(role.stack ? { stack: role.stack } : {}),
          })),
          education: education.map((entry) => ({
            institution: entry.institution,
            credential: `${entry.credential}, ${entry.field}`,
            from: entry.from,
            until: entry.until,
          })),
          skills: Object.fromEntries(skills.map((group) => [group.label, group.items])),
        }),
    },
    {
      ...webMcpToolInfo('list_projects'),
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['live', 'in-development', 'experimental'], description: 'Only projects with this status.' },
          featuredOnly: { type: 'boolean', description: 'Only the projects featured on the homepage.' },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: (input) => {
        const status = typeof input?.status === 'string' ? input.status : undefined
        const featuredOnly = input?.featuredOnly === true
        return text(
          projects
            .filter((project) => (status ? project.status === status : true))
            .filter((project) => (featuredOnly ? project.featured : true))
            .map(projectSummary),
        )
      },
    },
    {
      ...webMcpToolInfo('get_project'),
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', enum: projects.map((project) => project.id), description: 'The project id, as returned by list_projects.' },
        },
        required: ['id'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: (input) => {
        const project = projects.find((candidate) => candidate.id === input?.id)
        if (!project) return failure(`No project with id "${String(input?.id)}". Call list_projects for the ids.`)
        return text({
          ...projectSummary(project),
          capabilities: project.capabilities,
          howItWorks: project.howItWorks,
          ...(project.why ? { why: project.why } : {}),
          ...(project.install ? { install: project.install } : {}),
          ...(project.platform ? { platform: project.platform } : {}),
        })
      },
    },
    {
      ...webMcpToolInfo('list_posts'),
      inputSchema: {
        type: 'object',
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 50, description: 'At most this many posts.' },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: (input) => {
        const limit = typeof input?.limit === 'number' && input.limit > 0 ? Math.floor(input.limit) : posts.length
        return text(posts.slice(0, limit).map((post) => ({ ...post, url: absolute(`/blogs/${post.slug}/`) })))
      },
    },
    {
      ...webMcpToolInfo('get_contact_info'),
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: () =>
        text({
          name: person.name,
          email: person.email,
          links: person.links,
          studio: { name: studio.name, url: studio.url, note: 'Takes on client work; no published prices.' },
          timezone: person.timezone,
        }),
    },
    {
      ...webMcpToolInfo('navigate_to_section'),
      inputSchema: {
        type: 'object',
        properties: {
          section: { type: 'string', enum: [...SECTIONS], description: 'The section to show.' },
        },
        required: ['section'],
        additionalProperties: false,
      },
      execute: (input) => {
        const section = SECTIONS.find((candidate) => candidate === input?.section)
        if (!section) return failure(`Unknown section. Use one of: ${SECTIONS.join(', ')}.`)
        const onHome = pathname === '/' || pathname === '/hi/' || pathname === '/hi'
        const element = onHome ? document.getElementById(section) : null
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return text(`Scrolled to #${section}.`)
        }
        go(`/#${section}`)
        return text(`Navigating to ${absolute(`/#${section}`)}.`)
      },
    },
    {
      ...webMcpToolInfo('open_page'),
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', enum: pages, description: 'The site path to open.' },
        },
        required: ['path'],
        additionalProperties: false,
      },
      execute: (input) => {
        const path = pages.find((candidate) => candidate === input?.path)
        if (!path) return failure(`Unknown page. Use one of: ${pages.join(', ')}.`)
        go(path)
        return text(`Opening ${absolute(path)}.`)
      },
    },
  ]
}

/**
 * Registers the site's WebMCP tools on every page, so a browser agent can read the profile,
 * projects, posts and contact details from the page's own data and move around the site
 * without scraping. Renders nothing, and does nothing where the API is absent.
 */
export function WebMcpTools({ posts }: { readonly posts: readonly WebMcpPost[] }) {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const context = modelContext()
    if (!context || typeof context.registerTool !== 'function') return

    const controller = new AbortController()
    const tools = buildTools(posts, (path) => router.push(path), pathname)

    for (const tool of tools) {
      try {
        // A promise per the explainer, a plain value in early builds; a rejection (permission
        // denied, name taken) must not surface as an unhandled error on a portfolio page.
        Promise.resolve(context.registerTool(tool, { signal: controller.signal })).catch(() => {})
      } catch {
        // Same reasoning for implementations that throw synchronously.
      }
    }

    return () => {
      controller.abort()
      if (typeof context.unregisterTool === 'function') {
        for (const tool of tools) {
          try {
            context.unregisterTool(tool.name)
          } catch {
            // Already gone with the aborted signal.
          }
        }
      }
    }
  }, [posts, router, pathname])

  return null
}
