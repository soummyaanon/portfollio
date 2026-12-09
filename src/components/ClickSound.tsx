'use client'

import { useEffect } from 'react'

/**
 * A mouse-switch click on everything that can be clicked: a crisp press as the button goes down
 * and a lighter, higher release as it comes back up, the two halves a good microswitch makes.
 *
 * The sound is synthesised, not fetched. Each half is a burst of noise about a millisecond long
 * (the contact snapping over) run through a few tuned resonators: a bright ping for the switch
 * leaf, a higher one for its overtone, and a short low one for the shell. They ring for a few
 * milliseconds and are gone. Both halves are rendered once into buffers the first time they are
 * needed and replayed from memory after that: no file, no request. The audio context is only
 * created inside a real gesture, which is the one moment a browser lets a page make sound, so
 * nothing is set up for a visitor who never clicks.
 *
 * Only controls click: links, buttons, toggles and the like. Clicking empty page is silent.
 */
const CLICKABLE =
  'a[href], button, summary, label, select, [role="button"], [role="radio"], [role="switch"], [role="tab"], [role="link"], [role="menuitem"], [role="checkbox"], input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"]'

const LEVEL = 0.32

/** One resonant mode of the switch: its pitch in Hz, how long it rings (s), and its share. */
type Mode = readonly [frequency: number, decay: number, amplitude: number]

const PRESS: readonly Mode[] = [
  [3300, 0.0042, 1],
  [6200, 0.0024, 0.55],
  [1150, 0.0085, 0.5],
]
const RELEASE: readonly Mode[] = [
  [4100, 0.003, 1],
  [7300, 0.0018, 0.45],
  [1500, 0.005, 0.3],
]

let context: AudioContext | null = null
let press: AudioBuffer | null = null
let release: AudioBuffer | null = null

function render(ctx: AudioContext, modes: readonly Mode[]): AudioBuffer {
  const rate = ctx.sampleRate
  const length = Math.floor(rate * 0.04)
  const out = ctx.createBuffer(1, length, rate)
  const data = out.getChannelData(0)

  // The excitation: a ~1 ms noise burst with an instant attack, the leaf snapping over.
  const excite = new Float32Array(length)
  const burst = Math.floor(rate * 0.0012)
  for (let i = 0; i < burst; i++) excite[i] = (Math.random() * 2 - 1) * Math.exp(-i / (burst * 0.35))

  // Each mode is a two-pole resonator driven by that burst: y = x + 2r·cos(ω)·y₁ − r²·y₂.
  for (const [frequency, decay, amplitude] of modes) {
    const r = Math.exp(-1 / (decay * rate))
    const c = 2 * r * Math.cos((2 * Math.PI * frequency) / rate)
    const r2 = r * r
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < length; i++) {
      const y = excite[i]! + c * y1 - r2 * y2
      y2 = y1
      y1 = y
      data[i]! += y * amplitude
    }
  }

  // The click itself on top: the raw burst, which is what makes it read as crisp, not tonal.
  for (let i = 0; i < burst; i++) data[i]! += excite[i]! * 0.6

  let peak = 0
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(data[i]!))
  if (peak > 0) for (let i = 0; i < length; i++) data[i]! /= peak
  return out
}

function ensure(): AudioContext | null {
  if (context) return context
  const AudioContextClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return null
  context = new AudioContextClass({ latencyHint: 'interactive' })
  return context
}

function play(half: 'press' | 'release', delay = 0) {
  const ctx = ensure()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume()
  press ??= render(ctx, PRESS)
  release ??= render(ctx, RELEASE)

  const source = ctx.createBufferSource()
  source.buffer = half === 'press' ? press : release
  // A hair of pitch drift, so a run of clicks does not sound like one sample on repeat.
  source.playbackRate.value = 0.97 + Math.random() * 0.06
  const gain = ctx.createGain()
  gain.gain.value = half === 'press' ? LEVEL : LEVEL * 0.55
  source.connect(gain).connect(ctx.destination)
  source.start(ctx.currentTime + delay)
}

function isClickable(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  const control = target.closest(CLICKABLE)
  if (!control) return false
  return !(control as HTMLButtonElement).disabled && control.getAttribute('aria-disabled') !== 'true'
}

export function ClickSound() {
  useEffect(() => {
    // The press sounds as the button goes down and the release as it comes up, only for a press
    // that started on a control. Keyboard activation arrives as a click with no pointer behind
    // it (`detail` 0) and gets both halves, a key's travel apart.
    let armed = false

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || !event.isPrimary) return
      armed = isClickable(event.target)
      if (armed) play('press')
    }
    function onPointerUp(event: PointerEvent) {
      if (!armed || !event.isPrimary) return
      armed = false
      play('release')
    }
    function onClick(event: MouseEvent) {
      if (event.detail !== 0 || !isClickable(event.target)) return
      play('press')
      play('release', 0.075)
    }

    const options = { capture: true, passive: true } as const
    window.addEventListener('pointerdown', onPointerDown, options)
    window.addEventListener('pointerup', onPointerUp, options)
    window.addEventListener('pointercancel', onPointerUp, options)
    window.addEventListener('click', onClick, options)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, options)
      window.removeEventListener('pointerup', onPointerUp, options)
      window.removeEventListener('pointercancel', onPointerUp, options)
      window.removeEventListener('click', onClick, options)
    }
  }, [])

  return null
}
