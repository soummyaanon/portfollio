'use client'

import * as React from 'react'

import { createStallWatch, hasGpu } from '@/lib/webgl'

/**
 * The hero's second slide: a Starship launch, from the pad to the catch. Nothing of it is fetched
 * until `wanted`, which the carousel sets when the visitor first heads for it; until it is up, and
 * for good on a machine that cannot draw it, the slide shows a still of the catch.
 *
 * It runs only while its slide is on screen and starts from the countdown each time it is come
 * back to. Hovering brings in its colours, as on the black hole.
 */
export function StarshipLaunch({ wanted }: { readonly wanted: boolean }) {
  const host = React.useRef<HTMLDivElement>(null)
  const [live, setLive] = React.useState(false)

  React.useEffect(() => {
    const node = host.current
    if (!node || !wanted) return
    let left = false
    let cleanup: (() => void) | undefined
    void hasGpu()
      .then(async (gpu) => {
        if (!gpu || left) return
        const { createLaunchScene, STILL_SECOND } = await import('./scene')
        if (!left) cleanup = mount(createLaunchScene, STILL_SECOND, node)
      })
      .catch((error) => console.warn('Starship unavailable:', error))

    function mount(createLaunchScene: typeof import('./scene').createLaunchScene, still: number, container: HTMLDivElement) {
      const view = createLaunchScene(container, { small: container.clientWidth < 640 })
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
      let ready = false
      let visible = false
      let frame = 0
      let last = 0
      let colour = 0
      const mouse = window.matchMedia('(hover: hover)')

      const hold = () => {
        view.seek(still)
        view.frame(0, colour)
      }

      // Full resolution to begin with, stepped down while frames run long. A step is won back after
      // a steady stretch, since the cause is often something else on the machine; if that step then
      // has to be given up again, this machine's level is found and it stays there.
      let quality = 1
      let raised = false
      let found = false
      let average = 12
      let settled = 0
      const stalled = createStallWatch()

      const tick = (now: number) => {
        frame = 0
        if (!visible || reduced.matches) return
        const passed = last ? now - last : 16
        last = now
        // Asked each frame and not taken from pointer events: a swipe or a key can bring the slide
        // in under a mouse that never moves.
        const over = mouse.matches && container.matches(':hover')
        colour += ((over ? 1 : 0) - colour) * 0.06
        view.frame(Math.min(passed / 1000, 1 / 20), colour)
        average += (Math.min(passed, 100) - average) * 0.05
        if (++settled > 60 && average > 24 && quality > 0.5) {
          quality = Math.max(0.5, quality - 0.17)
          if (raised) found = true
          view.setQuality(quality)
          settled = 0
          average = 12
        } else if (quality < 1 && !found && settled > 360 && average < 18.5) {
          quality = Math.min(1, quality + 0.17)
          raised = true
          view.setQuality(quality)
          settled = 0
        }
        // A machine that says it has a GPU and still cannot keep up gets the still.
        if (stalled(passed) && quality <= 0.5) return setLive(false)
        frame = requestAnimationFrame(tick)
      }
      const wake = () => {
        if (!ready || !visible) return
        if (reduced.matches) hold()
        else if (!frame) {
          last = 0
          frame = requestAnimationFrame(tick)
        }
      }

      const resizer = new ResizeObserver(() => {
        view.resize(container.clientWidth, container.clientHeight)
        if (ready && !frame) view.frame(0, colour)
      })
      resizer.observe(container)
      view.resize(container.clientWidth, container.clientHeight)

      const watcher = new IntersectionObserver(
        (entries) => {
          const now = (entries.at(-1)?.intersectionRatio ?? 0) > 0.02
          if (now && !visible && !reduced.matches && aside(container)) view.seek(0)
          visible = now
          wake()
        },
        { threshold: [0, 0.03] },
      )
      watcher.observe(container)

      reduced.addEventListener('change', wake)

      void view.ready.then(() => {
        if (left) return
        ready = true
        if (reduced.matches) hold()
        setLive(true)
        wake()
      })

      return () => {
        cancelAnimationFrame(frame)
        watcher.disconnect()
        resizer.disconnect()
        reduced.removeEventListener('change', wake)
        view.dispose()
      }
    }

    return () => {
      left = true
      cleanup?.()
      setLive(false)
    }
  }, [wanted])

  return (
    <div className="starship-slide relative h-full w-full">
      {wanted && <div aria-hidden className="starship-still absolute inset-0" />}
      <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-700 ${live ? '' : 'opacity-0'}`} />
    </div>
  )
}

/** Whether the slide is arriving from beside the frame, rather than scrolling back up the page. */
function aside(node: HTMLElement) {
  const track = node.closest('[data-hero-track]')
  if (!track) return true
  return Math.abs(node.getBoundingClientRect().left - track.getBoundingClientRect().left) > 4
}
