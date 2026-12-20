import type { Voice } from './about'
import { person } from './profile'

/**
 * The privacy notice, as data, so the /privacy page and /privacy.md say the same thing.
 *
 * Every statement here describes code in this repository:
 *  · Vercel Web Analytics — `<Analytics />` in src/app/layout.tsx.
 *  · PostHog — src/components/PostHogProvider.tsx, which only starts when
 *    NEXT_PUBLIC_POSTHOG_KEY is set at build time. Whether it is set is read from the same
 *    variable here, so the notice cannot claim the opposite of what the build ships.
 *  · Fonts are bundled by next/font and served from this domain; the GitHub calendar is
 *    fetched at build time, not from the visitor's browser.
 *
 * Two voices, like the About page (see about.ts): the page is the owner speaking, the
 * Markdown twin keeps the third person. The statements are the same in both.
 */

export const PRIVACY_UPDATED = '2026-12-03'

export interface PolicySection {
  readonly heading: string
  readonly paragraphs: readonly string[]
}

export function privacySections(
  voice: Voice = 'third',
  posthogEnabled = Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
): PolicySection[] {
  const me = voice === 'first'
  return [
    {
      heading: 'Summary',
      paragraphs: [
        me
          ? `This is my personal website; I’m ${person.name}. It is a static site: there are no accounts, no sign-up, no forms that store what you type, and no advertising. You can read every page without telling me anything about yourself.`
          : `This is the personal website of ${person.name}. It is a static site: there are no accounts, no sign-up, no forms that store what you type, and no advertising. You can read every page without giving any personal information.`,
      ],
    },
    {
      heading: 'Hosting',
      paragraphs: [
        `${me ? 'I host the site' : 'The site is hosted'} on Vercel. Like any web host, ` +
          'Vercel processes the technical details of each request (such as IP address, user agent and the URL requested) to deliver the page and protect the service. See Vercel’s privacy policy at https://vercel.com/legal/privacy-policy.',
      ],
    },
    {
      heading: 'Analytics',
      paragraphs: [
        `${me ? 'I use' : 'The site uses'} Vercel Web Analytics to count page views. ` +
          'It does not set cookies, and reports are aggregated: which pages were visited, the referring site, and the visitor’s country, browser, operating system and device type. See https://vercel.com/docs/analytics/privacy-policy.',
        posthogEnabled
          ? `${me ? 'I also use' : 'The site also uses'} PostHog product analytics (US region), which records page views, interactions and JavaScript errors so ${me ? 'I can find and fix problems' : 'problems can be found and fixed'}. ` +
            'PostHog may store an identifier in your browser’s local storage or a cookie. See https://posthog.com/privacy.'
          : 'The code includes PostHog product analytics, but it only runs when a PostHog project key is configured at build time, and this build has none, so nothing is sent to PostHog.',
      ],
    },
    {
      heading: 'Things the site does not do',
      paragraphs: [
        `${me ? 'I do not' : 'It does not'} sell or share personal data, run ads or ad trackers, or load fonts ` +
          'or the GitHub contribution graph from third parties at view time (both are bundled when the site is built). The WebMCP tools in the page read the site’s own public data only and send nothing anywhere.',
      ],
    },
    {
      heading: 'Email',
      paragraphs: [
        me
          ? `If you email me at ${person.email}, your message is handled by Gmail and I keep it only to reply to you. I do not add it to any list.`
          : `If you email ${person.email}, your message is handled by Gmail and kept only to reply to you. It is not added to any list.`,
      ],
    },
    {
      heading: 'Links to other sites',
      paragraphs: [
        'Pages link to GitHub, LinkedIn, X, npm, project sites and the Bixai studio site. Those sites have their own privacy policies.',
      ],
    },
    {
      heading: 'Contact',
      paragraphs: [me ? `Questions or requests about your data come straight to me: ${person.email}.` : `Questions or requests about your data: ${person.email}.`],
    },
  ]
}
