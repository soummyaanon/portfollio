import { describe, expect, it } from 'vitest'

import { PERSON_ID, personReferenceSchema, personSchema, profilePageSchema } from '@/lib/seo'

describe('profile page structured data', () => {
  it('gives a translated profile page a Person its mainEntity resolves to', () => {
    const page = profilePageSchema({ description: 'd', dateModified: '2026-06-01', locale: 'hi' })
    const reference = personReferenceSchema()

    expect(page.mainEntity).toEqual({ '@id': PERSON_ID })
    expect(reference['@type']).toBe('Person')
    expect(reference['@id']).toBe(PERSON_ID)
    expect(reference.name).toBe(personSchema('d').name)
    expect(reference.sameAs).toEqual(personSchema('d').sameAs)
  })
})
