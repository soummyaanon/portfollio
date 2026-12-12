'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * A 1-bit dither that fills its box, after the profile card in the GitHub README: a light
 * field is thresholded against a Bayer matrix (or noise) into square dots, in the box's text
 * colour (`currentColor`), so it follows the theme. Under the dots a faint wash of the same
 * light can blend the pattern into the page.
 *
 * Cheap by construction. The canvas holds one pixel per dot and the browser scales it up
 * with `image-rendering: pixelated`, so a band a thousand pixels wide is a few thousand
 * pixels to write, not tens of thousands of rectangles to fill, at any pixel density. A frame
 * is one pass over a typed array and one `putImageData`. Every field on the page shares one
 * ticker at 15 frames a second and only joins it while on screen; the wash is a static CSS
 * gradient. Under reduced motion each field is drawn once and holds still.
 *
 * Several looks are defined as variants; `?dither=1`…`?dither=6` previews each on any page.
 */

/** Where the light is in the box. */
export type DitherShape =
  | 'left' // densest at the right edge, fading left
  | 'sides' // densest at both side edges, gone in the middle

interface Variant {
  readonly name: string
  /** One dot, in CSS px. */
  readonly dot: number
  /** 4 or 8: Bayer matrix; 0: random grain, reseeded every frame. */
  readonly matrix: 0 | 4 | 8
  /** The densest the dither gets, 0–1. */
  readonly peak: number
  /** How quickly the light falls off from its edge. */
  readonly curve: number
  /** Opacity of the dots. */
  readonly ink: number
  /** Opacity of the soft wash under the dots; 0 for none. */
  readonly wash: number
  /** How strongly drifting cloud breaks up the light, 0–1. */
  readonly flow: number
  /** A band of light that sweeps along the box, and how bright it is. */
  readonly sweep?: number
  /** The light swells and fades this fast. */
  readonly breathe?: number
}

const VARIANTS: readonly Variant[] = [
  { name: 'Hard drift', dot: 3, matrix: 4, peak: 0.95, curve: 1.3, ink: 0.7, wash: 0, flow: 0.6 },
  { name: 'Hard sweep', dot: 2, matrix: 8, peak: 0.8, curve: 1.5, ink: 0.7, wash: 0, flow: 0.25, sweep: 0.7 },
  { name: 'Blended drift', dot: 3, matrix: 4, peak: 0.8, curve: 1.6, ink: 0.45, wash: 0.14, flow: 0.55 },
  { name: 'Blended breathe', dot: 2, matrix: 8, peak: 0.85, curve: 1.7, ink: 0.42, wash: 0.16, flow: 0.35, breathe: 0.9 },
  { name: 'Dark grain', dot: 2, matrix: 0, peak: 0.75, curve: 1.6, ink: 0.24, wash: 0.1, flow: 0.4 },
  { name: 'Dark flow', dot: 3, matrix: 4, peak: 0.7, curve: 1.3, ink: 0.22, wash: 0.08, flow: 0.9 },
]

/** The variant used when the URL asks for none. */
const DEFAULT_VARIANT = 5
const FPS = 15

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const BAYER8 = (() => {
  const out: number[] = []
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) out.push(BAYER4[(y % 4) * 4 + (x % 4)]! * 4 + [0, 2, 3, 1][((y >> 2) << 1) | (x >> 2)]!)
  return out
})()

/** A 256×256 lattice of random values, made once: value noise reads it instead of hashing. */
const LATTICE = (() => {
  const values = new Float32Array(256 * 256)
  let state = 0x9e3779b9
  for (let i = 0; i < values.length; i++) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    values[i] = (state >>> 0) / 4294967296
  }
  return values
})()

function lattice(x: number, y: number) {
  return LATTICE[((y & 255) << 8) | (x & 255)]!
}

/** Smooth value noise, 0–1. */
function noise(x: number, y: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = lattice(ix, iy)
  const b = lattice(ix + 1, iy)
  const c = lattice(ix, iy + 1)
  const d = lattice(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function density(shape: DitherShape, u: number) {
  return shape === 'left' ? u : Math.max(0, 1 - Math.min(u, 1 - u) * 2.4)
}

/** The colour as RGB, whatever syntax the browser reports it in (oklch included). */
function toRgb(colour: string): [number, number, number] {
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!probe) return [255, 255, 255]
  probe.fillStyle = colour
  probe.fillRect(0, 0, 1, 1)
  const [r = 255, g = 255, b = 255] = probe.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

function useVariant(): Variant {
  const index = React.useSyncExternalStore(
    () => () => {},
    () => {
      const asked = Number(new URLSearchParams(window.location.search).get('dither'))
      return Number.isInteger(asked) && asked >= 1 && asked <= VARIANTS.length ? asked - 1 : DEFAULT_VARIANT
    },
    () => DEFAULT_VARIANT,
  )
  return VARIANTS[index] ?? VARIANTS[0]!
}

/** One ticker for every field on the page, so many small fields cost one loop. */
const fields = new Set<(time: number) => void>()
let frame = 0
let last = 0
function tick(now: number) {
  frame = fields.size ? requestAnimationFrame(tick) : 0
  if (now - last < 1000 / FPS - 1) return
  last = now
  for (const draw of fields) draw(now / 1000)
}
function join(draw: (time: number) => void) {
  fields.add(draw)
  if (!frame) frame = requestAnimationFrame(tick)
}
function leave(draw: (time: number) => void) {
  fields.delete(draw)
}

export function DitherField({ shape, className }: { readonly shape: DitherShape; readonly className?: string }) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  const variant = useVariant()

  React.useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    const { dot, matrix, peak, curve, ink, flow, sweep = 0, breathe = 0 } = variant
    const table = matrix === 8 ? BAYER8 : BAYER4
    const levels = matrix === 8 ? 64 : 16
    const seed = Math.floor(Math.random() * 256)

    let cols = 0
    let rows = 0
    let image: ImageData | null = null
    let pixels: Uint32Array | null = null
    let falloff = new Float32Array(0)
    let inkPixel = 0

    const paint = () => {
      const [r, g, b] = toRgb(getComputedStyle(canvas).color)
      // ImageData is RGBA in memory; on every platform browsers run on, a Uint32 reads it little-endian.
      inkPixel = ((Math.round(ink * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0
    }

    const measure = () => {
      cols = Math.max(1, Math.round(canvas.clientWidth / dot))
      rows = Math.max(1, Math.round(canvas.clientHeight / dot))
      canvas.width = cols
      canvas.height = rows
      image = context.createImageData(cols, rows)
      pixels = new Uint32Array(image.data.buffer)
      // The edge falloff depends only on the column: work it out once per size.
      falloff = new Float32Array(cols)
      for (let col = 0; col < cols; col++) falloff[col] = Math.pow(density(shape, (col + 0.5) / cols), curve)
    }

    const draw = (time: number) => {
      if (!image || !pixels) return
      const swell = breathe ? 0.75 + 0.25 * Math.sin(time * breathe) : 1
      const sweepAt = ((time / 6) % 1.4) - 0.2
      const driftX = seed - time * 0.6
      const driftY = time * 0.15
      const grain = Math.floor(time * 12) * 7919
      pixels.fill(0)
      for (let col = 0; col < cols; col++) {
        const edge = falloff[col]!
        if (edge <= 0) continue
        const u = (col + 0.5) / cols
        let base = edge * peak * swell
        if (sweep) base += sweep * Math.exp(-(((u - sweepAt) / 0.07) ** 2)) * Math.sqrt(edge)
        const nx = col / 7 + driftX
        for (let row = 0; row < rows; row++) {
          // Drifting cloud, sliding along the box, so the dots shift as the light moves.
          const light = base * (1 - flow + flow * 2 * noise(nx, row / 3 + driftY))
          const threshold = matrix
            ? (table[(row % matrix) * matrix + (col % matrix)]! + 0.5) / levels
            : LATTICE[(col * 131 + row * 257 + grain) & 65535]!
          if (light > threshold) pixels[row * cols + col] = inkPixel
        }
      }
      context.putImageData(image, 0, 0)
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const sync = () => {
      if (visible && !reduced.matches) join(draw)
      else {
        leave(draw)
        draw(12)
      }
    }

    paint()
    measure()
    draw(12)
    const resize = new ResizeObserver(() => {
      measure()
      draw(performance.now() / 1000)
    })
    resize.observe(canvas)
    // The ink is the theme's: re-read it when the theme class on <html> changes.
    const theme = new MutationObserver(() => {
      paint()
      draw(performance.now() / 1000)
    })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    const seen = new IntersectionObserver((entries) => {
      visible = Boolean(entries.at(-1)?.isIntersecting)
      sync()
    })
    seen.observe(canvas)
    reduced.addEventListener('change', sync)

    return () => {
      leave(draw)
      resize.disconnect()
      theme.disconnect()
      seen.disconnect()
      reduced.removeEventListener('change', sync)
    }
  }, [shape, variant])

  // The wash is static, so it is CSS: a gradient in the same ink, under the dots.
  const tint = `color-mix(in srgb, currentColor ${Math.round(variant.wash * 100)}%, transparent)`
  const wash = !variant.wash
    ? undefined
    : shape === 'left'
      ? `linear-gradient(to right, transparent, ${tint})`
      : `linear-gradient(to right, ${tint}, transparent 42%, transparent 58%, ${tint})`

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{ backgroundImage: wash }}
      className={cn('dither-fill pointer-events-none block [image-rendering:pixelated]', className)}
    />
  )
}
