import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { education, projects, roles } from '@/data/profile'
import { languageAlternates, localeFromPath } from '@/i18n/config'
import { dictionary } from '@/i18n/dictionaries'
import { HINDI, localizedProfile } from '@/i18n/profile'

describe('Hindi profile overlay', () => {
  // A record without a translation would ship its English prose on the Hindi page. It does
  // not break anything, which is exactly why it needs a test to be noticed.
  it('translates every role, school and project', () => {
    for (const role of roles) {
      expect(HINDI.roles[role.id], `role ${role.id}`).toBeDefined()
      if (role.summary) expect(HINDI.roles[role.id]?.summary, `role ${role.id} summary`).toBeTruthy()
      if (role.location) expect(HINDI.roles[role.id]?.location, `role ${role.id} location`).toBeTruthy()
    }
    for (const entry of education) {
      expect(HINDI.education[entry.id], `education ${entry.id}`).toBeDefined()
      expect(HINDI.education[entry.id]?.focus).toHaveLength(entry.focus.length)
    }
    for (const project of projects) {
      const text = HINDI.projects[project.id]
      expect(text, `project ${project.id}`).toBeDefined()
      expect(text?.tagline && text.summary && text.linkLabel, `project ${project.id} prose`).toBeTruthy()
      expect(text?.capabilities, `project ${project.id} capabilities`).toHaveLength(
        project.capabilities.length,
      )
    }
  })

  it('has no translation for a record that no longer exists', () => {
    const ids = (records: readonly { id: string }[]) => records.map((record) => record.id).sort()
    expect(Object.keys(HINDI.roles).sort()).toEqual(ids(roles))
    expect(Object.keys(HINDI.education).sort()).toEqual(ids(education))
    expect(Object.keys(HINDI.projects).sort()).toEqual(ids(projects))
  })

  it('never changes a fact, only the prose around it', () => {
    const hindi = localizedProfile('hi')
    hindi.projects.forEach((project, at) => {
      expect(project.name).toBe(projects[at]?.name)
      expect(project.url).toBe(projects[at]?.url)
      expect(project.status).toBe(projects[at]?.status)
    })
    hindi.roles.forEach((role, at) => {
      expect(role.from).toBe(roles[at]?.from)
      expect(role.until).toBe(roles[at]?.until)
      expect(role.stack).toEqual(roles[at]?.stack)
    })
  })

  it('returns the records themselves for English', () => {
    expect(localizedProfile('en').projects).toBe(projects)
  })
})

describe('dictionaries', () => {
  it('give Hindi twelve month names', () => {
    expect(dictionary('hi').months).toHaveLength(12)
  })

})

describe('locale paths', () => {
  it('reads the language from the URL prefix', () => {
    expect(localeFromPath('/')).toBe('en')
    expect(localeFromPath('/projects/')).toBe('en')
    expect(localeFromPath('/hi')).toBe('hi')
    expect(localeFromPath('/hi/blogs/')).toBe('hi')
    // A path that merely starts with the letters is not the prefix.
    expect(localeFromPath('/hiring/')).toBe('en')
  })

  it('declares every language and an x-default as alternates', () => {
    expect(languageAlternates('/projects/')).toEqual({
      en: '/projects/',
      hi: '/hi/projects/',
      'x-default': '/projects/',
    })
  })
})

describe('language redirect', () => {
  // The dock's language switch is gone, so nothing can send a visitor back from Hindi. A
  // redirect from `/` to `/hi/` (the old `lang=hi` cookie one, or one on the browser's
  // language) would strand them there.
  const config = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8')) as {
    routes: { headers?: Record<string, string> }[]
  }

  it('never sends the English homepage to the Hindi one', () => {
    expect(config.routes.filter((rule) => rule.headers?.Location === '/hi/')).toEqual([])
  })
})
