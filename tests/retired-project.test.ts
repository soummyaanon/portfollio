import { describe, expect, it } from 'vitest'

import { projects } from '@/data/profile'
import { projectProofs } from '@/data/verify'
import { projectSchema } from '@/lib/seo'

const live = projects.find((project) => project.status === 'live')!

describe('a retired project', () => {
  it('is the only kind that may have no link', () => {
    for (const project of projects) expect(Boolean(project.url) || project.status === 'retired', project.id).toBe(true)
  })

  it('points structured data at its own page here, not at a dead site', () => {
    expect(projectSchema({ ...live, status: 'retired', url: undefined }).url).toMatch(new RegExp(`/projects/${live.id}/$`))
  })

  it('is not offered as something to check', () => {
    expect(projectProofs().every((proof) => proof.links.length > 0)).toBe(true)
  })
})
