'use client'

import * as React from 'react'

import { hasGpu } from '@/lib/webgl'

import './neural.css'

/**
 * The neural network sculpture as a decoration at the foot of the home page. It is scenery, not
 * a section: nothing on it answers the pointer or the keyboard, it has no label and no
 * controls, and assistive tech never hears of it. It lies on its side (the stylesheet turns the
 * canvas a quarter), rolls slowly about its own length while it is on screen, and sends one
 * wave out from its core each time it scrolls into view. The interactive figure with its
 * guided tour is still in `NeuralNetwork.tsx`.
 *
 * Three.js and the scene load only when the decoration comes within a screen of the viewport.
 * Without WebGL or a GPU to draw it, the space simply stays empty.
 */
export function NeuralDecor() {
  const host = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const node = host.current
    if (!node) return
    let cancelled = false
    let cleanup: (() => void) | null = null

    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        near.disconnect()
        hasGpu()
          .then(async (gpu) => {
            if (!gpu || cancelled) return
            const { createNeuralScene } = await import('./scene')
            if (!cancelled) cleanup = mount(createNeuralScene, node)
          })
          .catch((error) => console.warn('3D network unavailable:', error))
      },
      { rootMargin: '100% 0px' },
    )
    near.observe(node)

    function mount(createNeuralScene: typeof import('./scene').createNeuralScene, container: HTMLDivElement) {
      // The host is turned a quarter, so its height is the width the network is seen at.
      const view = createNeuralScene(container, { small: container.clientHeight < 640 })
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

      // One loop, running only while the decoration is on screen. Under reduced motion it
      // draws a still frame and stops.
      let visible = false
      let frame = 0
      let last = 0
      const tick = (now: number) => {
        const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60
        last = now
        const active = view.frame(reduced.matches ? 0 : dt)
        frame = visible && (active || !reduced.matches) ? requestAnimationFrame(tick) : 0
        if (!frame) last = 0
      }
      const wake = () => {
        if (!frame && visible) frame = requestAnimationFrame(tick)
      }

      const watcher = new IntersectionObserver((entries) => {
        const entered = Boolean(entries.at(-1)?.isIntersecting)
        if (entered && !visible && !reduced.matches) view.wave()
        visible = entered
        if (visible) wake()
      })
      watcher.observe(container)
      const resizer = new ResizeObserver(() => {
        view.resize(container.clientWidth, container.clientHeight)
        wake()
      })
      resizer.observe(container)
      reduced.addEventListener('change', wake)
      const lost = (event: Event) => event.preventDefault()
      view.canvas.addEventListener('webglcontextlost', lost)

      view.resize(container.clientWidth, container.clientHeight)
      wake()

      return () => {
        cancelAnimationFrame(frame)
        frame = 0
        watcher.disconnect()
        resizer.disconnect()
        reduced.removeEventListener('change', wake)
        view.canvas.removeEventListener('webglcontextlost', lost)
        view.dispose()
      }
    }

    return () => {
      cancelled = true
      near.disconnect()
      cleanup?.()
    }
  }, [])

  return (
    <div aria-hidden className="nn-decor">
      <div ref={host} className="nn-decor-host" />
    </div>
  )
}
