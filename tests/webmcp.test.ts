import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

import { describe, expect, it } from 'vitest'

import { WEBMCP_TOOLS } from '@/lib/webmcp'

const root = path.join(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'public', 'webmcp.js'), 'utf8')
// Written by `npm run generate-agent-files`, which `npm test` runs first.
const siteData = JSON.parse(fs.readFileSync(path.join(root, 'public', 'webmcp-data.json'), 'utf8'))

interface Registered {
  name: string
  title?: string
  description: string
  inputSchema: { type: string; properties: Record<string, { description?: string }>; required?: string[] }
  annotations?: { readOnlyHint?: boolean }
  execute(input?: Record<string, unknown>): unknown
}

function load(on: 'document' | 'navigator') {
  const tools: Registered[] = []
  const assigned: string[] = []
  const context = { registerTool: (tool: Registered) => (tools.push(tool), Promise.resolve()) }
  const document: Record<string, unknown> = { getElementById: () => null }
  if (on === 'document') document.modelContext = context
  const window = { location: { pathname: '/', assign: (to: string) => assigned.push(to) } }
  const fetch = async () => ({ ok: true, status: 200, json: async () => siteData })
  vm.runInNewContext(source, {
    document,
    navigator: on === 'navigator' ? { modelContext: context } : {},
    window,
    fetch,
    Promise,
    JSON,
    Math,
  })
  return { tools, assigned }
}

describe('public/webmcp.js', () => {
  it('registers exactly the tools src/lib/webmcp.ts documents, with the same text', () => {
    const { tools } = load('document')
    expect(tools.map(({ name, title, description }) => ({ name, title, description }))).toEqual(
      WEBMCP_TOOLS.map(({ name, title, description }) => ({ name, title, description })),
    )
  })

  it('falls back to navigator.modelContext when the document has none', () => {
    expect(load('navigator').tools).toHaveLength(WEBMCP_TOOLS.length)
  })

  it('spells every registration out literally, on document.modelContext', () => {
    const literal = [...source.matchAll(/document\.modelContext\.registerTool\(\{\s*name: '([a-z_]+)',/g)].map((match) => match[1])
    expect(literal).toEqual(WEBMCP_TOOLS.map((tool) => tool.name))
  })

  it('describes every parameter and marks the reads read-only', () => {
    for (const tool of load('document').tools) {
      expect(tool.inputSchema.type).toBe('object')
      for (const property of Object.values(tool.inputSchema.properties)) {
        expect(property.description).toBeTruthy()
      }
      const reads = /^(get|list)_/.test(tool.name)
      expect(tool.annotations?.readOnlyHint).toBe(reads)
    }
  })

  it('answers from the generated site data', async () => {
    const { tools, assigned } = load('document')
    const call = async (name: string, input: Record<string, unknown> = {}) => {
      const tool = tools.find((candidate) => candidate.name === name)!
      return (await tool.execute(input)) as { content: { text: string }[]; isError?: boolean }
    }

    const profile = JSON.parse((await call('get_profile')).content[0].text)
    expect(profile.name).toBe('Soumyaranjan Panda')
    expect(profile.verify.profiles.length).toBeGreaterThan(0)
    expect(JSON.stringify(profile)).not.toContain('Undisclosed')

    const contact = JSON.parse((await call('get_contact_info')).content[0].text)
    expect(contact.email).toContain('@')

    const projects = JSON.parse((await call('list_projects', { status: 'live' })).content[0].text)
    expect(projects.length).toBeGreaterThan(0)
    expect(projects.every((project: { status: string }) => project.status === 'live')).toBe(true)

    const detail = JSON.parse((await call('get_project', { id: projects[0].id })).content[0].text)
    expect(detail.capabilities.length).toBeGreaterThan(0)
    expect((await call('get_project', { id: 'nope' })).isError).toBe(true)

    expect(JSON.parse((await call('list_posts', { limit: 1 })).content[0].text)).toHaveLength(1)

    expect((await call('open_page', { path: '/elsewhere/' })).isError).toBe(true)
    await call('open_page', { path: '/projects/' })
    expect(assigned).toEqual(['/projects/'])
  })
})
