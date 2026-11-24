import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from './config'

/** The time zones a browser in India reports. `Asia/Calcutta` is the older spelling. */
const INDIA_TIME_ZONES = ['Asia/Kolkata', 'Asia/Calcutta']

/** `hi` or `hi-IN`, but not a language that merely starts with the letters, like `hil`. */
const HINDI = /^hi(?:-|$)/i

/**
 * Whether the dock's language switch should pulse once to say a Hindi page exists.
 *
 * For someone reading English who has never picked a language and is either in India or has a
 * browser that puts Hindi first. The browser's time zone answers "in India" without a server or
 * an IP lookup. A saved choice in either direction means they already know about the switch, so
 * it stays quiet. It is an invitation, never a redirect: an English browser in India is usually
 * someone who chose English, and redirecting on language is what search engines advise against.
 */
export function shouldNudge({
  locale,
  timeZone,
  language,
  cookie,
}: {
  readonly locale: Locale
  readonly timeZone: string | undefined
  /** The browser's first-choice language, `navigator.language`. */
  readonly language?: string
  readonly cookie: string
}): boolean {
  if (locale !== DEFAULT_LOCALE) return false
  const inIndia = Boolean(timeZone && INDIA_TIME_ZONES.includes(timeZone))
  const prefersHindi = Boolean(language && HINDI.test(language))
  if (!inIndia && !prefersHindi) return false
  return !cookie.split(/;\s*/).some((entry) => entry.startsWith(`${LOCALE_COOKIE}=`))
}
