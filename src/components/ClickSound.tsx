'use client'

import { useEffect } from 'react'

/**
 * A real mouse click on everything that can be clicked.
 *
 * The recording (public/audio/click.mp3, 12 KB) holds both halves of a click: the press and,
 * about 90 ms later, the release. It is split in two when it is decoded, so the press plays as
 * the button goes down and the release as it comes back up, and the sound keeps time with the
 * finger however long it is held. The split points are found in the audio itself (the first
 * transient, then the next one after a gap), which also trims the silence an MP3 encoder pads
 * the start with, so nothing lags the press.
 *
 * The file is fetched once the page is idle and kept as bytes. It is decoded the first time a
 * control is pressed, inside the gesture, which is the one moment a browser lets a page start
 * audio. Clicking empty page is silent.
 */
const SOURCE = '/audio/click.mp3'
const LEVEL = 0.55

const CLICKABLE =
  'a[href], button, summary, label, select, [role="button"], [role="radio"], [role="switch"], [role="tab"], [role="link"], [role="menuitem"], [role="checkbox"], input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"]'

interface Halves {
  readonly buffer: AudioBuffer
  /** Where each half starts and how long it runs, in seconds. */
  readonly press: readonly [number, number]
  readonly release: readonly [number, number]
}

let bytes: Promise<ArrayBuffer | null> | null = null
let context: AudioContext | null = null
let halves: Promise<Halves | null> | null = null

function prefetch() {
  bytes ??= fetch(SOURCE)
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .catch(() => null)
  return bytes
}

/** First sample past `threshold` from `from` on, in samples; -1 if there is none. */
function onset(data: Float32Array, from: number, threshold: number) {
  for (let i = Math.max(0, from); i < data.length; i++) if (Math.abs(data[i]!) > threshold) return i
  return -1
}

function split(buffer: AudioBuffer): Halves {
  const data = buffer.getChannelData(0)
  const rate = buffer.sampleRate
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]!))
  const threshold = peak * 0.15

  const lead = Math.round(rate * 0.001)
  const down = Math.max(0, onset(data, 0, threshold) - lead)
  // The release is the next transient after the press has rung out.
  const upAt = onset(data, down + Math.round(rate * 0.06), threshold)
  const up = upAt === -1 ? -1 : upAt - lead * 2

  if (up === -1) {
    // One transient only: the whole thing is the press, and the release is silent.
    return { buffer, press: [down / rate, buffer.duration - down / rate], release: [0, 0] }
  }
  return {
    buffer,
    press: [down / rate, (up - down) / rate],
    release: [up / rate, Math.min(0.12, buffer.duration - up / rate)],
  }
}

function load(): Promise<Halves | null> | null {
  if (halves) return halves
  const AudioContextClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return null
  const ctx = (context = new AudioContextClass({ latencyHint: 'interactive' }))
  halves = prefetch().then(async (data) => {
    if (!data) return null
    try {
      // decodeAudioData detaches what it is given, so it gets a copy.
      return split(await ctx.decodeAudioData(data.slice(0)))
    } catch {
      return null
    }
  })
  return halves
}

function play(half: 'press' | 'release', delay = 0) {
  const loading = load()
  if (!loading || !context) return
  const ctx = context
  if (ctx.state === 'suspended') void ctx.resume()

  void loading.then((sound) => {
    if (!sound) return
    const [offset, duration] = sound[half]
    if (duration <= 0) return
    const source = ctx.createBufferSource()
    source.buffer = sound.buffer
    // A hair of pitch drift, so a run of clicks does not sound like one sample on repeat.
    source.playbackRate.value = 0.98 + Math.random() * 0.04
    const gain = ctx.createGain()
    gain.gain.value = LEVEL
    source.connect(gain).connect(ctx.destination)
    source.start(ctx.currentTime + delay, offset, duration)
  })
}

function isClickable(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  const control = target.closest(CLICKABLE)
  if (!control) return false
  return !(control as HTMLButtonElement).disabled && control.getAttribute('aria-disabled') !== 'true'
}

export function ClickSound() {
  useEffect(() => {
    // Fetch the bytes once the page has settled, so the first press has nothing to wait for.
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1500))
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout
    const idleId = idle(() => void prefetch())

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
      play('release', 0.08)
    }

    const options = { capture: true, passive: true } as const
    window.addEventListener('pointerdown', onPointerDown, options)
    window.addEventListener('pointerup', onPointerUp, options)
    window.addEventListener('pointercancel', onPointerUp, options)
    window.addEventListener('click', onClick, options)
    return () => {
      cancelIdle(idleId)
      window.removeEventListener('pointerdown', onPointerDown, options)
      window.removeEventListener('pointerup', onPointerUp, options)
      window.removeEventListener('pointercancel', onPointerUp, options)
      window.removeEventListener('click', onClick, options)
    }
  }, [])

  return null
}
