/**
 * Whether this machine can afford the WebGL figures.
 *
 * Without a GPU a browser still hands out a WebGL context, drawn on the CPU (SwiftShader,
 * llvmpipe, Microsoft's Basic Render Driver). The hero traces rays for every pixel; there a
 * frame takes most of a second, and the next call that needs an answer from the driver holds
 * the main thread until the queue drains. That is what froze the page for PageSpeed Insights,
 * whose machines have no GPU, and it does the same to anyone on a remote desktop or with
 * hardware acceleration turned off. They get a still picture instead.
 *
 * `failIfMajorPerformanceCaveat` is meant to refuse such contexts but Chrome does not always
 * honour it for SwiftShader, so the renderer's name is checked as well.
 */

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|basic render|software/i

export function isSoftwareRenderer(name: string) {
  return SOFTWARE_RENDERER.test(name)
}

type Canvas = HTMLCanvasElement | OffscreenCanvas

/** The renderer's name, or null if there is no usable WebGL2. Self-contained: the worker runs its source. */
function readRenderer(canvas: Canvas): string | null {
  const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) as WebGL2RenderingContext | null
  if (!gl) return null
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}

/** How long the worker may take. A driver slower than this is no place for a ray tracer. */
const PROBE_TIMEOUT = 4000

function probe(): Promise<string | null> {
  const here = () => readRenderer(document.createElement('canvas'))
  // The first context a page asks for waits on the GPU process, 150 ms and up. In a worker
  // that wait is not the main thread's.
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(here())

  return new Promise((resolve) => {
    const source = `const read = ${readRenderer.toString()}
try { postMessage({ name: read(new OffscreenCanvas(1, 1)) }) } catch { postMessage({ failed: true }) }`
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const worker = new Worker(url)
    const finish = (name: string | null) => {
      window.clearTimeout(timer)
      worker.terminate()
      URL.revokeObjectURL(url)
      resolve(name)
    }
    const timer = window.setTimeout(() => finish(null), PROBE_TIMEOUT)
    // No WebGL2 in workers (older Safari) says nothing about the page itself: ask there.
    worker.onmessage = ({ data }: MessageEvent<{ name?: string | null; failed?: true }>) => finish(data.name ?? here())
    worker.onerror = () => finish(here())
  })
}

let verdict: Promise<boolean> | undefined

/** Resolves once per page load: true if WebGL2 is there and a GPU is behind it. */
export function hasGpu(): Promise<boolean> {
  verdict ??= probe().then(
    (name) => name !== null && !isSoftwareRenderer(name),
    () => false,
  )
  return verdict
}

/**
 * The share of a figure that has to show for it to run, and the one threshold to observe it at.
 * Not `isIntersecting`: a carousel slide that has gone lies edge to edge with the frame, which
 * counts as intersecting, so its figure would never hear that it had left.
 */
export const SHOWING = 0.02

/**
 * Watches frame times for a machine that says it has a GPU and cannot keep up anyway. Feed it
 * each frame's duration in ms; it returns true once several in a row were very slow. A single
 * long gap is a background tab coming back, not strain.
 */
export function createStallWatch(slow = 250, limit = 4) {
  let run = 0
  return (dt: number) => {
    run = dt >= slow ? run + 1 : 0
    return run >= limit
  }
}
