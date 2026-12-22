import './globals.css'
import { EdgeBlur } from '@/components/EdgeBlur'
import { GpuEffects } from '@/components/GpuEffects'
import { Grain } from '@/components/Grain'
import type { Metadata, Viewport } from 'next'
import { Figtree, Noto_Sans_Devanagari, Space_Mono } from 'next/font/google'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'

import { ThemeProvider } from './components/ThemeProvider'
import { NavigationDock } from '@/components/ui/dock'
import { ClickSound } from '@/components/ClickSound'
import { PostHogProvider } from '../components/PostHogProvider'
import { OPEN_GRAPH_DEFAULTS, SITE_URL, siteKeywords } from '@/lib/seo'
import { person, studio } from '@/data/profile'
import { HtmlLang } from '@/i18n/HtmlLang'

/**
 * The machine voice: `--font-mono`. Every section label, every date and count, and the
 * whole machine view are set in it; titles and text are Figtree.
 *
 * Named for the face, not the role: Tailwind's theme key is `--font-mono`, and a
 * font-loader variable of the same name would resolve to itself.
 */
const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
})

/**
 * Text and titles: `--font-sans` and `--font-display`. A proportional geometric sans, open
 * and friendly at reading sizes and firm when cut heavy for titles, paired with the
 * monospace the way gurbinder.dev pairs them. A variable face, so every weight from 300 to
 * 900 is one file.
 */
const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree',
  display: 'swap',
})

/**
 * Hindi. Figtree and Space Mono have no Devanagari, so this sits behind both of them in every
 * stack (see globals.css) and the browser reaches it glyph by glyph. Not preloaded, and its
 * @font-face carries a Devanagari unicode-range, so an English page never downloads it.
 */
const devanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-devanagari',
  display: 'swap',
  preload: false,
})

/**
 * Vercel's Geist Pixel, two cuts: Circle (`--font-geist-pixel-circle`) for the name, Grid
 * (`--font-geist-pixel-grid`) for the intro sentence. Local woff2 files inside the `geist`
 * package, so no network font request. One weight only (500); emphasis inside them comes
 * from contrast, never a synthesized bold.
 *
 * Declared here rather than imported from `geist/font/pixel`: that module declares all five
 * cuts, and next/font preloads every face a module declares, so importing two of them put
 * three unused fonts (Square, Triangle, Line: 75 KB) ahead of the page on every first visit.
 * The fallback list is written out twice because the font loader takes literals only.
 */
const geistPixelCircle = localFont({
  src: '../../node_modules/geist/dist/fonts/geist-pixel/GeistPixel-Circle.woff2',
  variable: '--font-geist-pixel-circle',
  weight: '500',
  fallback: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Roboto Mono', 'Menlo', 'Monaco', 'Liberation Mono', 'DejaVu Sans Mono', 'Courier New', 'monospace'],
  adjustFontFallback: false,
})

const geistPixelGrid = localFont({
  src: '../../node_modules/geist/dist/fonts/geist-pixel/GeistPixel-Grid.woff2',
  variable: '--font-geist-pixel-grid',
  weight: '500',
  fallback: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Roboto Mono', 'Menlo', 'Monaco', 'Liberation Mono', 'DejaVu Sans Mono', 'Courier New', 'monospace'],
  adjustFontFallback: false,
})

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // The theme is forced dark, so the browser chrome matches the dark --background whatever
  // the visitor's system preference.
  themeColor: '#0b0d0e',
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${person.name} — ${person.title}, Founder of ${studio.name}`,
    template: `%s — ${person.name}`,
  },
  description:
    'I’m a builder making healthcare AI, agentic automation, and fully autonomous software that make life easier.',
  authors: [{ name: person.name, url: SITE_URL }],
  creator: person.name,
  robots: 'index, follow, max-image-preview:large, max-snippet:-1',
  // Ownership tokens for Google Search Console and Bing Webmaster Tools, read at build time.
  // Both are public by design (they ship in the HTML); env vars only so a re-verification is
  // a dashboard change, not a commit. Unset, no tag is emitted. A DNS-verified domain
  // property needs neither.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
  },
  // Not a ranking signal — a topical fingerprint for retrieval systems that embed the head
  // alongside the body. Derived from the profile so it cannot drift from what the page says,
  // and the same list the WebSite JSON-LD carries as `keywords`.
  keywords: siteKeywords(),
  icons: {
    icon: '/favicon-2025.png?v=2',
    shortcut: '/favicon-2025.png?v=2',
    apple: '/favicon-2025.png?v=2',
  },
  applicationName: person.name,
  openGraph: OPEN_GRAPH_DEFAULTS,
  twitter: {
    card: 'summary_large_image',
    creator: '@SoumyapX',
    images: ['/og.png?v=3'],
  },
}

// Note: no `alternates.canonical` here on purpose. A canonical set on the root layout
// resolves to the same URL for every route, which previously told search engines that
// every page was a duplicate of the homepage. Each route declares its own.

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // The font variables go on <html>, not <body>: Tailwind defines `--font-sans` and
    // `--font-mono` on :root, and there they can only see variables set on <html>. On
    // <body> they resolved to nothing and the text fell back to the system face.
    <html lang="en" className={`${figtree.variable} ${spaceMono.variable} ${devanagari.variable} ${geistPixelGrid.variable} ${geistPixelCircle.variable}`} suppressHydrationWarning>
      <body>
        <EdgeBlur />
        <Grain />
        <GpuEffects />
        {/* Hoisted into <head> by React. Declared here rather than in `metadata.alternates`
            because a child route setting `alternates.canonical` replaces the whole
            `alternates` object, which would silently drop this on every page but one.
            It is how an agent that has not been told about /llms.txt discovers it. */}
        <link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt" />
        <link
          rel="alternate"
          type="text/plain"
          href="/llms-full.txt"
          title="llms-full.txt"
        />
        <link rel="ard" type="application/json" href="/.well-known/ard.json" />
        <link rel="alternate" type="application/rss+xml" href="/feed.xml" title="Soumyaranjan Panda — Writing" />
        <HtmlLang />
        <PostHogProvider />
        {/* The WebMCP tools: a plain static script, not a bundled component, so each
            registerTool() call is readable as written (see public/webmcp.js). Async, so React
            hoists it into <head>; it does nothing in browsers without document.modelContext. */}
        <script async src="/webmcp.js" />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          {children}
          <NavigationDock />
          <ClickSound />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
