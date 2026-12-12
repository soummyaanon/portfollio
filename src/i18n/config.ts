/**
 * Which languages the site is published in, and where each one lives.
 *
 * English is the default and keeps the unprefixed URLs it always had — every canonical,
 * inbound link and search listing stays where it was. Every other language is a prefix:
 * Hindi is `/hi/`, `/hi/projects/`, `/hi/blogs/`. Adding a language is one entry here, one
 * dictionary, one profile overlay and one folder under `src/app/`.
 *
 * The site is a static export, so `/` and `/hi/` are two prebuilt files, and nothing redirects
 * between them: not on the browser's language, which Google advises against, and no longer on
 * a cookie, since the dock's language switch that wrote it is gone. hreflang tells search
 * engines about `/hi/`.
 */

export const LOCALES = ['en', 'hi'] as const
export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'en'

/** Open Graph's spelling of each locale. */
export const OG_LOCALES: Record<Locale, string> = {
  en: 'en_US',
  hi: 'hi_IN',
}

/**
 * The routes that exist in every language. A blog post is not translated, so only these get
 * `hreflang` alternates.
 */
export const TRANSLATED_PATHS = ['/', '/projects/', '/blogs/'] as const

function prefix(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? '' : `/${locale}`
}

/** `/hi/projects/` → `hi`; anything without a language prefix is English. */
export function localeFromPath(pathname: string): Locale {
  const first = pathname.split('/')[1]
  return LOCALES.find((locale) => locale !== DEFAULT_LOCALE && locale === first) ?? DEFAULT_LOCALE
}

/** A language-neutral path (`/projects/`) as it is spelled in `locale` (`/hi/projects/`). */
export function localizePath(path: string, locale: Locale): string {
  return `${prefix(locale)}${path}`
}

/** `hreflang` alternates for a translated route, in the shape Next's metadata expects. */
export function languageAlternates(path: (typeof TRANSLATED_PATHS)[number]): Record<string, string> {
  return {
    ...Object.fromEntries(LOCALES.map((locale) => [locale, localizePath(path, locale)])),
    'x-default': path,
  }
}
