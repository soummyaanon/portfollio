import { person } from '@/data/profile'

/**
 * The WebMCP tools this site registers, by name. One list read by both the client component
 * that registers them (`src/components/WebMcpTools.tsx`) and the /developers page that
 * documents them, so the page cannot describe a tool the browser does not get. Kept out of
 * the `'use client'` module because a server component importing a constant from one gets a
 * client reference, not the value.
 */
export const WEBMCP_TOOLS = [
  {
    name: 'get_profile',
    title: 'Profile and résumé',
    description: `The résumé of ${person.name}, the owner of this site: title, location, focus, current work, employment history, education and skills.`,
  },
  {
    name: 'list_projects',
    title: 'List projects',
    description: `Projects built by ${person.name}, with links, status, stack and source repository where public. Optional filters: status, featuredOnly.`,
  },
  {
    name: 'get_project',
    title: 'Project details',
    description: 'Full detail for one project by id: what it does, how it works, its stack, install command and source link.',
  },
  {
    name: 'list_posts',
    title: 'List blog posts',
    description: `Blog posts written by ${person.name}, newest first, with URL, date and excerpt. Optional: limit.`,
  },
  {
    name: 'get_contact_info',
    title: 'Contact information',
    description: `How to reach ${person.name}: email, social profiles, and the studio he takes client work through.`,
  },
  {
    name: 'navigate_to_section',
    title: 'Go to homepage section',
    description: 'Scroll the homepage to a section (work, github, education, projects, tools, writing), navigating there first if needed.',
  },
  {
    name: 'open_page',
    title: 'Open a page',
    description: 'Navigate this tab to a page on this site: the homepage, projects, writing, the developer page, a project or a post.',
  },
] as const

export type WebMcpToolName = (typeof WEBMCP_TOOLS)[number]['name']

export function webMcpToolInfo(name: WebMcpToolName) {
  const info = WEBMCP_TOOLS.find((tool) => tool.name === name)
  if (!info) throw new Error(`Unknown WebMCP tool: ${name}`)
  return { name: info.name, title: info.title, description: info.description }
}
