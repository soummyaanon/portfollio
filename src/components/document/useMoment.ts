'use client'

import { useEffect, type RefObject } from 'react'

/**
 * Mounts one taste-skill scroll moment on the element behind `ref`, through the kit's own loader
 * (`public/moments/moments.js`), and takes it down again when the element unmounts.
 *
 * The loader normally scans the document once on import. That suits a static page, not this one:
 * React mounts sections after the module has run, and the mode toggle unmounts and remounts the
 * whole reading view. So the loader is put in manual mode and each host mounts itself.
 *
 * Every moment shows its finished state under reduced motion, on a phone, and when the module
 * fails to load, so a failure here costs the motion and nothing else.
 */

type MomentHost = HTMLElement & {
  __moment?: { destroy?: () => void }
  __momentP?: Promise<unknown>
  __momentChain?: Promise<void>
}

type MomentsModule = { mount: (el: HTMLElement) => Promise<unknown> }

const LOADER = '/moments/moments.js'
let loader: Promise<MomentsModule> | null = null

function loadMoments() {
  if (!loader) {
    ;(window as unknown as { __momentsManual?: boolean }).__momentsManual = true
    loader = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ LOADER) as Promise<MomentsModule>
  }
  return loader
}

/**
 * `restore` puts back text the moment split into per-letter spans, keyed by the selector of the
 * split element. React owns that text node, and in development Strict Mode mounts every effect
 * twice: without the restore, the second mount would find nothing left to split.
 */
export function useMoment(ref: RefObject<HTMLElement | null>, options?: { readonly restore?: string }) {
  const restore = options?.restore

  useEffect(() => {
    const el = ref.current as MomentHost | null
    if (!el) return

    // Mounts and teardowns on one element run strictly in turn, so a remount never finds the
    // previous mount still alive (the loader's mount() would hand that one back).
    let cancelled = false
    el.__momentChain = (el.__momentChain ?? Promise.resolve())
      .then(async () => {
        if (cancelled) return
        const moments = await loadMoments()
        if (!cancelled) await moments.mount(el)
      })
      .catch((error: unknown) => {
        console.warn('moment failed to load', error)
      })

    return () => {
      cancelled = true
      el.__momentChain = (el.__momentChain ?? Promise.resolve()).then(() => {
        try {
          el.__moment?.destroy?.()
        } catch {
          // already gone with its element
        }
        delete el.__moment
        delete el.__momentP
        el.removeAttribute('data-moment-mounted')
        el.removeAttribute('data-moment-still')
        if (restore) {
          const split = el.querySelector<HTMLElement>(restore)
          const text = split?.getAttribute('aria-label')
          if (split && text && split.querySelector('.mo-w')) split.textContent = text
        }
      })
    }
  }, [ref, restore])
}
