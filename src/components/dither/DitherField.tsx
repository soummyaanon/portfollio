'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * A static 1-bit dither that fills its box, after the profile card in the GitHub README: a
 * light field is thresholded against a 4×4 Bayer matrix into square dots, in the box's text
 * colour (`currentColor`), so it follows the theme.
 *
 * Drawn once with a 2D canvas at device resolution, every dot a whole number of device
 * pixels; redrawn only when the box resizes or the theme changes. No animation loop, no
 * WebGL, nothing for assistive tech or a crawler.
 */

/** Where the light is in the box. */
export type DitherShape =
  | 'left' // densest at the right edge, fading left
  | 'sides' // densest at both side edges, gone in the middle

function density(shape: DitherShape, u: number): number {
  switch (shape) {
    case 'left':
      return u
    case 'sides':
      return Math.max(0, 1 - Math.min(u, 1 - u) * 2.4)
  }
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

export function DitherField({
  shape,
  dot = 3,
  peak = 0.75,
  curve = 1.6,
  className,
}: {
  readonly shape: DitherShape
  /** One dot, in CSS px: the card's 3px cells. */
  readonly dot?: number
  /** The densest the dither gets, 0–1. */
  readonly peak?: number
  /** How quickly the light falls off: higher keeps it closer to its edge. */
  readonly curve?: number
  readonly className?: string
}) {
  const ref = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const draw = () => {
      const dpr = window.devicePixelRatio || 1
      const width = Math.round(canvas.clientWidth * dpr)
      const height = Math.round(canvas.clientHeight * dpr)
      if (!width || !height) return
      canvas.width = width
      canvas.height = height
      const size = Math.max(1, Math.round(dot * dpr))
      context.clearRect(0, 0, width, height)
      context.fillStyle = getComputedStyle(canvas).color
      for (let x = 0, col = 0; x < width; x += size, col++) {
        const light = Math.pow(density(shape, (x + size / 2) / width), curve) * peak
        for (let y = 0, row = 0; y < height; y += size, row++) {
          if (light > (BAYER4[(row % 4) * 4 + (col % 4)]! + 0.5) / 16) context.fillRect(x, y, size, size)
        }
      }
    }

    draw()
    const resize = new ResizeObserver(draw)
    resize.observe(canvas)
    // The ink is the theme's: redraw when the theme class on <html> changes.
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      resize.disconnect()
      theme.disconnect()
    }
  }, [shape, dot, peak, curve])

  return <canvas ref={ref} aria-hidden className={cn('dither-fill pointer-events-none block', className)} />
}
