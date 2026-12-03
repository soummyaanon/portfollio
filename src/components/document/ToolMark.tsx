import { ShadcnUi } from '@/components/ui/svgs/shadcnUi'

/**
 * Brand marks, keyed by the exact string in `skills`. Not every tool has one and that is
 * fine — "Anthropic SDK" has no vendored mark and should not be given a stand-in glyph. Items
 * without a mark simply render as their name, which is also why the name is always present
 * even when a mark is: the logo is recognition, the word is the content, and a wall of
 * unlabelled logos is a guessing game for anyone who does not already know the ecosystem.
 *
 * Three entries are deliberately absent even though a file exists for them:
 *  · Next.js and Go — the vendored files are wordmarks, and a wordmark set beside the same
 *    word just prints the name twice.
 *  · Node.js — the vendored file fills its paths from `url(#a)` and `url(#c)`, gradients it
 *    never defines, so it renders as an invisible gap. The Next.js *icon* is broken the same
 *    way. Both are upstream extraction bugs, not something to paper over here.
 */
const MARKS: Readonly<Record<string, string>> = {
  TypeScript: '/marks/typescript.svg',
  JavaScript: '/marks/javascript.svg',
  Python: '/marks/python.svg',
  React: '/marks/react.svg',
  'shadcn/ui': 'inline',
  'OpenAI SDK': '/marks/openai.svg',
  PostgreSQL: '/marks/postgresql.svg',
  MongoDB: '/marks/mongodb.svg',
  Prisma: '/marks/prisma.svg',
  Git: '/marks/git.svg',
}

/**
 * One tool: its mark, desaturated, followed by its name.
 *
 * The marks arrive as full-colour brand SVGs, several of them with gradients, and this page
 * has no hue anywhere. Rather than hand-editing thirteen files into greyscale, a filter does
 * it at paint time — `grayscale` flattens them to tone, and in dark mode `invert` follows,
 * because a black wordmark on a near-black ground is not a subtle logo, it is an absent one.
 * The filter is on the wrapper rather than the SVG so it composites once.
 */
export function ToolMark({ name }: { readonly name: string }) {
  const mark = MARKS[name]

  return (
    <span className="tool-mark">
      {mark && (
        // Height-constrained with a free width. These are not all square — the MongoDB
        // leaf is 1:2 and the React atom is 9:8 — and forcing them into a square box
        // distorts them.
        <span
          aria-hidden
          className="tool-mark-glyph"
        >
          {/* Files under public/marks, exported once from the vendored components in
              src/components/ui/svgs: inline, the marks were 35 KB of path data repeated on
              every load and in every copy the marquee renders. shadcn/ui stays inline
              because it strokes with currentColor, which an <img> cannot inherit. */}
          {/* A plain <img>: next/image adds a wrapper and inline styles to a 16px decorative mark, and with
              `images.unoptimized` it has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {mark === 'inline' ? <ShadcnUi /> : <img src={mark} alt="" width={16} height={16} decoding="async" loading="lazy" />}
        </span>
      )}
      {name}
    </span>
  )
}

export function hasToolMark(name: string): boolean {
  return name in MARKS
}
