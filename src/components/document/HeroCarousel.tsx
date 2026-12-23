'use client'

import * as React from 'react'

import { AudioToggle } from './AudioToggle'
import { SignalPlate } from './SignalPlate'
import { StarshipLaunch } from '@/components/figures/starship/StarshipLaunch'

const SLIDES = ['Starship launch', 'Black hole'] as const

/**
 * The hero's two scenes side by side: a Starship launch, and the black hole to swipe to. The black
 * hole is not started until the visitor first heads for it.
 *
 * It is a native scroller with snap points, so a finger, a trackpad and the arrow keys all move it
 * the way everything else on the machine moves, with no gesture code. Only dragging with a mouse
 * is added, since a scroller does not do that itself. Whichever scene is out of view is clipped
 * away, and both scenes already stop when they are not on screen.
 */
export function HeroCarousel() {
  const track = React.useRef<HTMLDivElement>(null)
  const [current, setCurrent] = React.useState(0)
  const [wanted, setWanted] = React.useState(false)

  const go = React.useCallback((index: number) => {
    const node = track.current
    if (!node) return
    if (index > 0) setWanted(true)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollTo({ left: index * node.clientWidth, behavior: still ? 'auto' : 'smooth' })
  }, [])

  function onScroll() {
    const node = track.current
    if (!node) return
    if (node.scrollLeft > 4) setWanted(true)
    setCurrent(Math.round(node.scrollLeft / Math.max(node.clientWidth, 1)))
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    go(Math.min(SLIDES.length - 1, Math.max(0, current + step)))
  }

  // Mouse drag. Snapping is let go of while the hand holds the slide and given back on release.
  const drag = React.useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null)
  function onPointerDown(event: React.PointerEvent) {
    const node = track.current
    if (!node || event.pointerType !== 'mouse' || event.button !== 0) return
    drag.current = { id: event.pointerId, x: event.clientX, from: node.scrollLeft, moved: false }
  }
  function onPointerMove(event: React.PointerEvent) {
    const node = track.current
    const held = drag.current
    if (!node || !held || event.pointerId !== held.id) return
    const by = event.clientX - held.x
    if (!held.moved) {
      if (Math.abs(by) < 6) return
      held.moved = true
      node.setPointerCapture(held.id)
      node.dataset.held = ''
    }
    node.scrollLeft = held.from - by
  }
  function onPointerEnd(event: React.PointerEvent) {
    const node = track.current
    const held = drag.current
    drag.current = null
    if (!node || !held?.moved) return
    const by = event.clientX - held.x
    const start = Math.round(held.from / node.clientWidth)
    // A fifth of the way over is a decision.
    const to = Math.abs(by) > node.clientWidth * 0.18 ? start - Math.sign(by) : start
    go(Math.min(SLIDES.length - 1, Math.max(0, to)))
    window.setTimeout(() => delete node.dataset.held, 500)
  }

  return (
    <div role="group" aria-roledescription="carousel" aria-label="Hero scenes" onKeyDown={onKeyDown} className="relative mx-auto flow-root w-full max-w-[var(--measure-column)]">
      <div
        ref={track}
        data-hero-track
        className="hero-track"
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div role="group" aria-roledescription="slide" aria-label="A Starship launch: liftoff, staging and the booster caught by the tower" className="hero-slide">
          <StarshipLaunch />
        </div>
        <div role="group" aria-roledescription="slide" aria-label="A black hole with a ship in orbit around it" className="hero-slide">
          <SignalPlate wanted={wanted} />
        </div>
      </div>

      <div className="absolute bottom-0 left-1/2 z-10 flex -translate-x-1/2">
        {SLIDES.map((name, index) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-current={current === index || undefined}
            onClick={() => go(index)}
            className="hero-mark grid h-8 w-9 place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            <span aria-hidden />
          </button>
        ))}
      </div>

      {/* Outside the slides on purpose: the control must not move or fade with either scene. */}
      <AudioToggle />
    </div>
  )
}
