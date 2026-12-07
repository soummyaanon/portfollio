'use client'

import type { ReactNode } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'

/**
 * Scroll reveals for the reading view.
 *
 * A block rises a little, sharpens out of a soft blur and fades in the first time it comes on
 * screen; a list does the same row by row. Once only: scrolling back up never hides anything
 * again. Under reduced motion it is a plain short fade, with no movement and no blur.
 *
 * The blur is cleared to `filter: none` when the reveal ends, not left at `blur(0px)`: any
 * filter makes the element a containing block for fixed descendants, which would trap the
 * portrait viewer's full-screen overlay inside the masthead.
 */

const EASE = [0.22, 1, 0.36, 1] as const

/** Trips when the block's top is a little way up from the bottom of the screen. */
const VIEWPORT = { once: true, margin: '0px 0px -8% 0px' } as const

function rise(reduced: boolean, delay = 0): Variants {
  return reduced
    ? {
        hidden: { opacity: 0 },
        shown: { opacity: 1, transition: { duration: 0.4, ease: 'easeOut', delay } },
      }
    : {
        hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
        shown: {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          transition: { duration: 0.9, ease: EASE, delay },
          transitionEnd: { filter: 'none' },
        },
      }
}

function stagger(reduced: boolean, gap: number, delay: number): Variants {
  return {
    hidden: {},
    shown: { transition: { staggerChildren: reduced ? 0 : gap, delayChildren: delay } },
  }
}

const TAGS = {
  div: motion.div,
  ol: motion.ol,
  ul: motion.ul,
  li: motion.li,
  p: motion.p,
} as const

type Tag = keyof typeof TAGS

interface Props {
  readonly as?: Tag
  readonly className?: string
  readonly children?: ReactNode
}

/** One block that reveals itself when it comes on screen. */
export function Reveal({ as = 'div', className, children, delay = 0 }: Props & { readonly delay?: number }) {
  const reduced = useReducedMotion() ?? false
  const Tag = TAGS[as] as typeof motion.div

  return (
    <Tag className={className} variants={rise(reduced, delay)} initial="hidden" whileInView="shown" viewport={VIEWPORT}>
      {children}
    </Tag>
  )
}

/** A group whose `RevealItem` children reveal one after another, `gap` seconds apart. */
export function RevealGroup({
  as = 'div',
  className,
  children,
  gap = 0.08,
  delay = 0,
}: Props & { readonly gap?: number; readonly delay?: number }) {
  const reduced = useReducedMotion() ?? false
  const Tag = TAGS[as] as typeof motion.div

  return (
    <Tag className={className} variants={stagger(reduced, gap, delay)} initial="hidden" whileInView="shown" viewport={VIEWPORT}>
      {children}
    </Tag>
  )
}

/** One step of a `RevealGroup`: it takes its cue from the group, never from its own position. */
export function RevealItem({ as = 'div', className, children }: Props) {
  const reduced = useReducedMotion() ?? false
  const Tag = TAGS[as] as typeof motion.div

  return (
    <Tag className={className} variants={rise(reduced)}>
      {children}
    </Tag>
  )
}
