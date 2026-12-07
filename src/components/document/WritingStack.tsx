'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import type { PostSummary } from './types'

/**
 * `2026-08-01` as `Aug 01 2026`: day, short month and year in the order the page's locale
 * puts them, without its punctuation. Read as UTC, so the server and a browser in any
 * timezone print the same day.
 */
function postDate(value: string, dateLocale: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(dateLocale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .formatToParts(date)
    .filter((part) => part.type !== 'literal')
    .map((part) => part.value)
    .join(' ')
}

/**
 * The writing list as a pile of index cards. Every card shows its top strip, the date and the
 * title, so the list still scans at a glance; exactly one card is drawn out of the pile with
 * its excerpt showing. Which one follows the pointer and the keyboard focus, and it starts on
 * the newest piece, so the pile is always the same height and nothing below it moves.
 *
 * Each card is a plain link. A finger has no hover, so the first tap on a closed card draws it
 * out and the second follows the link. Drawn in globals.css under `.writing-stack`.
 */
export function WritingStack({
  posts,
  dateLocale,
  postLang,
}: {
  readonly posts: readonly PostSummary[]
  /** A BCP 47 tag for the dates, e.g. `en-US`. */
  readonly dateLocale: string
  /** Set when the pieces are in another language than the page around them. */
  readonly postLang?: string
}) {
  const [active, setActive] = useState(0)
  // True between a finger landing on a closed card and the click that follows it. Read at
  // pointerdown, because focus opens the card before the click arrives.
  const tapOpens = useRef(false)

  return (
    <ol className="writing-stack measure-column mt-[var(--space-group)]">
      {posts.map((post, index) => (
        <li key={post.slug} className="writing-card" data-open={index === active || undefined}>
          <Link
            href={`/blogs/${post.slug}/`}
            className="writing-link"
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setActive(index)
            }}
            onPointerDown={(event) => {
              tapOpens.current = event.pointerType !== 'mouse' && index !== active
            }}
            onPointerCancel={() => {
              tapOpens.current = false
            }}
            onKeyDown={() => {
              tapOpens.current = false
            }}
            onFocus={() => setActive(index)}
            onClick={(event) => {
              if (!tapOpens.current) return
              tapOpens.current = false
              event.preventDefault()
              setActive(index)
            }}
          >
            <span className="writing-strip">
              <time dateTime={post.date} className="writing-date field-label">
                {postDate(post.date, dateLocale)}
              </time>
              <span lang={postLang} className="writing-title font-display text-title">
                {post.title}
              </span>
              <ArrowUpRight aria-hidden className="writing-arrow" />
            </span>
            <span className="writing-body">
              <span className="writing-clip">
                <span lang={postLang} className="writing-excerpt text-fine">
                  {post.excerpt}
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}
