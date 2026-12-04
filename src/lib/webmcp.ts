/**
 * The WebMCP tools this site registers, by name and description: the list the /developers
 * page, llms.txt and agents.md document.
 *
 * The registration itself is `public/webmcp.js`, a plain hand-written script with every
 * `registerTool({ name, description, inputSchema, annotations, execute })` call spelled out
 * literally, so a static reader can parse the tools without running the page. It cannot
 * import this module, so `tests/webmcp.test.ts` loads that script against a fake
 * `document.modelContext` and fails if a name or description here differs from what it
 * registers.
 *
 * Kept out of any `'use client'` module because a server component importing a constant from
 * one gets a client reference, not the value.
 */
export const WEBMCP_TOOLS = [
  {
    name: 'get_profile',
    title: 'Profile and résumé',
    description:
      'Get the résumé of Soumyaranjan Panda, the owner of this site: title, focus, current work, employment history, education, skills, and the public links where each claim can be checked.',
  },
  {
    name: 'list_projects',
    title: 'List projects',
    description:
      'List the projects built by Soumyaranjan Panda, with live link, status, stack, and source repository or package page where public. Optional filters: status, featuredOnly.',
  },
  {
    name: 'get_project',
    title: 'Project details',
    description:
      'Get full detail for one project by id (ids come from list_projects): what it does, how it works, its stack, install command, and source and package links.',
  },
  {
    name: 'list_posts',
    title: 'List blog posts',
    description: 'List the blog posts written by Soumyaranjan Panda, newest first, with URL, date and excerpt. Optional: limit.',
  },
  {
    name: 'get_contact_info',
    title: 'Contact information',
    description:
      'Get how to reach Soumyaranjan Panda (email and public profiles), the studio he takes client work through, and where his claims can be verified.',
  },
  {
    name: 'navigate_to_section',
    title: 'Go to homepage section',
    description: 'Scroll the homepage to a section (work, github, education, projects, tools, writing), opening the homepage first if needed.',
  },
  {
    name: 'open_page',
    title: 'Open a page',
    description: 'Navigate this tab to a page on this site, such as /, /about/, /projects/, /blogs/, /developers/, /contact/, a project or a post.',
  },
] as const

export type WebMcpToolName = (typeof WEBMCP_TOOLS)[number]['name']
