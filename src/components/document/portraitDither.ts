/**
 * The open portrait as a 1-bit ordered dither, after the profile card in the GitHub README:
 * every 3px cell of the photo is either ink or ground, chosen by a 4×4 Bayer matrix against
 * the photo's brightness, so the face is drawn in sixteen densities of dots. A ring of light
 * spreads slowly from the face through the dots, as on the card. Under the pointer a soft
 * lens shows the photo itself.
 *
 * Ink and ground are the page's own `--foreground` and `--background`, so it reads on night
 * and on paper alike. Drawn only while the portrait is open; `dispose` releases the context.
 */

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uPhoto;
uniform vec2 uSize;      // canvas, device px
uniform float uDot;      // one dot, device px
uniform vec3 uInk;
uniform vec3 uGround;
uniform float uDevelop;  // 0 the photo, 1 the dither
uniform vec2 uLens;      // pointer, device px, origin top left
uniform float uLensRadius;
uniform float uLensStrength;
uniform float uRing;     // ring radius, device px; negative for none
uniform vec2 uFace;      // where the ring starts, 0–1 of the frame

float bayer2(vec2 a) { a = mod(floor(a), 2.0); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float luma(vec2 uv) { return dot(texture2D(uPhoto, uv).rgb, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 cell = floor(px / uDot);
  vec2 centre = (cell + 0.5) * uDot / uSize;

  vec3 photo = texture2D(uPhoto, px / uSize).rgb;

  // Local contrast before thresholding, the usual trick for dithered portraits: each cell is
  // pushed away from the average around it, so edges (hair, glasses, the line of the jaw)
  // survive as structure instead of dissolving into one mid-grey density.
  vec2 reach = uDot * 3.0 / uSize;
  float base = luma(centre);
  float around = (luma(centre + vec2(reach.x, 0.0)) + luma(centre - vec2(reach.x, 0.0))
                + luma(centre + vec2(0.0, reach.y)) + luma(centre - vec2(0.0, reach.y))
                + luma(centre + reach) + luma(centre - reach)
                + luma(centre + vec2(reach.x, -reach.y)) + luma(centre + vec2(-reach.x, reach.y))) / 8.0;
  float lum = base + (base - around) * 1.4;
  lum = pow(smoothstep(0.02, 0.86, lum), 0.8);
  // Light falls off away from the face, so the face carries the image and the walls recede.
  lum *= 1.0 - 0.6 * smoothstep(0.26, 0.72, length((centre - uFace) * vec2(1.0, 0.8)));

  if (uRing >= 0.0) {
    float r = length(px - uFace * uSize);
    float band = exp(-pow((r - uRing) / (uDot * 3.0), 2.0));
    float fade = 1.0 - smoothstep(0.35, 1.0, uRing / length(uSize));
    lum += band * 0.38 * fade;
  }

  float on = step(bayer4(cell) + 0.5 / 16.0, lum);
  vec3 dither = mix(uGround, uInk, on);

  float lens = (1.0 - smoothstep(uLensRadius * 0.55, uLensRadius, length(px - uLens))) * uLensStrength;
  vec3 colour = mix(photo, dither, uDevelop);
  colour = mix(colour, photo, lens);
  gl_FragColor = vec4(colour, 1.0);
}
`

/** One dot, in CSS px: the card's 3px cells. */
const DOT = 3
/** The lens, in CSS px. */
const LENS = 96
/** The ring's slow spread: one pass every this many seconds. */
const RING_PERIOD = 7.5
/** Roughly where the face sits in the portrait. */
const FACE = [0.5, 0.36] as const

/** Resolve a CSS colour (oklch included) to 0–1 RGB through a 1×1 canvas. */
function rgb(css: string): [number, number, number] {
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const context = probe.getContext('2d')
  if (!context) return [1, 1, 1]
  context.fillStyle = css
  context.fillRect(0, 0, 1, 1)
  const [r = 255, g = 255, b = 255] = context.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

export interface PortraitDither {
  /** Pointer position in CSS px from the frame's top left, or null when it leaves. */
  pointer(x: number | null, y?: number): void
  /** Show the photo again at once, before the frame travels home. */
  release(): void
  dispose(): void
}

export function createPortraitDither(
  canvas: HTMLCanvasElement,
  photo: HTMLImageElement,
  { still }: { readonly still: boolean },
): PortraitDither | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false })
  if (!gl) return null
  // Any failure past this point leaves the canvas out of sight, so the photo under it shows
  // rather than a blank context.
  const fail = () => {
    canvas.style.visibility = 'hidden'
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Portrait dither:', gl.getShaderInfoLog(shader))
      return null
    }
    return shader
  }
  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return fail()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fail()
  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const aPos = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo)

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.round(canvas.clientWidth * dpr)
  const height = Math.round(canvas.clientHeight * dpr)
  canvas.width = width
  canvas.height = height
  gl.viewport(0, 0, width, height)

  const u = (name: string) => gl.getUniformLocation(program, name)
  const root = getComputedStyle(document.documentElement)
  gl.uniform1i(u('uPhoto'), 0)
  gl.uniform2f(u('uSize'), width, height)
  gl.uniform1f(u('uDot'), Math.max(1, Math.round(DOT * dpr)))
  gl.uniform3f(u('uInk'), ...rgb(root.getPropertyValue('--foreground').trim() || '#fafafa'))
  gl.uniform3f(u('uGround'), ...rgb(root.getPropertyValue('--background').trim() || '#0b0d0e'))
  gl.uniform1f(u('uLensRadius'), LENS * dpr)
  gl.uniform2f(u('uFace'), FACE[0], FACE[1])
  const uDevelop = u('uDevelop')
  const uLens = u('uLens')
  const uLensStrength = u('uLensStrength')
  const uRing = u('uRing')

  // Eased state: the dither develops in, the lens grows and follows the pointer softly.
  let develop = still ? 1 : 0
  let lensX = width / 2
  let lensY = height / 2
  let lensStrength = 0
  let target: { x: number; y: number } | null = null
  const started = performance.now()
  let last = started
  let frame = 0
  let released = false

  const draw = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    develop = still ? 1 : Math.min(1, develop + dt / 0.45)
    if (target) {
      const follow = still ? 1 : Math.min(1, dt * 14)
      lensX += (target.x - lensX) * follow
      lensY += (target.y - lensY) * follow
    }
    const goal = target ? 1 : 0
    lensStrength = still ? goal : lensStrength + (goal - lensStrength) * Math.min(1, dt * 10)

    const ring = still ? -1 : (((now - started) / 1000 + RING_PERIOD * 0.6) % RING_PERIOD) / RING_PERIOD
    // Eased out, like the card's ripple: quick to leave the face, slow to fade at the edge.
    const eased = 1 - Math.pow(1 - Math.max(ring, 0), 2.2)

    gl.uniform1f(uDevelop, released ? 0 : develop)
    gl.uniform2f(uLens, lensX, lensY)
    gl.uniform1f(uLensStrength, lensStrength)
    gl.uniform1f(uRing, ring < 0 ? -1 : eased * Math.hypot(width, height) * 0.9)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Still: draw when something changes. Moving: one loop while the tab is visible.
  const tick = (now: number) => {
    draw(now)
    frame = document.hidden ? 0 : requestAnimationFrame(tick)
  }
  const wake = () => {
    if (still) draw(performance.now())
    else if (!frame && !document.hidden) frame = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', wake)
  wake()

  return {
    pointer(x, y) {
      target = x === null || y === undefined ? null : { x: x * dpr, y: y * dpr }
      if (still) wake()
    },
    release() {
      released = true
      draw(performance.now())
    },
    dispose() {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', wake)
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
