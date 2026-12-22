import { describe, expect, it } from 'vitest'

import { blogPostingSchema } from '@/lib/seo'

const post = { title: 't', excerpt: 'e', slug: 's', date: '2026-01-03' }

describe('blogPostingSchema dates', () => {
  it('reports a rewrite as the modified date and keeps the original publish date', () => {
    const schema = blogPostingSchema({ ...post, updated: '2026-12-23' })
    expect(schema.datePublished).toBe('2026-01-03T00:00:00+05:30')
    expect(schema.dateModified).toBe('2026-12-23T00:00:00+05:30')
  })

  it('falls back to the publish date', () => {
    expect(blogPostingSchema(post).dateModified).toBe('2026-01-03T00:00:00+05:30')
  })
})
