import * as THREE from 'three'

import { SCREEN_VERTEX } from './glsl'

/**
 * The picture, from light to screen. The solid scene is drawn in open-ended light with its depth;
 * the exhaust and cloud are marched at a lower resolution against that depth and laid over it;
 * what is too bright for the screen spills into a glow; and the result is developed: film curve,
 * then drained to grey by however much colour is not asked for.
 */

const LAY = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uScene; uniform sampler2D uVolume; uniform vec2 uStep;
void main() {
  // A small tent over the volume's own pixels takes out the pattern its marching leaves.
  vec4 v = texture(uVolume, vUv) * 0.25;
  v += (texture(uVolume, vUv + vec2(uStep.x, 0)) + texture(uVolume, vUv - vec2(uStep.x, 0)) + texture(uVolume, vUv + vec2(0, uStep.y)) + texture(uVolume, vUv - vec2(0, uStep.y))) * 0.125;
  v += (texture(uVolume, vUv + uStep) + texture(uVolume, vUv - uStep) + texture(uVolume, vUv + vec2(uStep.x, -uStep.y)) + texture(uVolume, vUv + vec2(-uStep.x, uStep.y))) * 0.0625;
  vec3 c = texture(uScene, vUv).rgb * v.a + v.rgb;
  outColor = vec4(min(c, vec3(60.0)), 1.0);
}`

const DOWN = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uFrom; uniform vec2 uStep; uniform float uFirst;
vec3 at(vec2 o) {
  vec3 c = texture(uFrom, vUv + o * uStep).rgb;
  // On the way in, single hot pixels are held down so they do not flash as they move.
  return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.12) : c;
}
void main() {
  outColor = vec4(at(vec2(0)) * 0.5 + (at(vec2(1)) + at(vec2(-1)) + at(vec2(1, -1)) + at(vec2(-1, 1))) * 0.125, 1.0);
}`

const UP = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uFrom; uniform vec2 uStep; uniform float uShare;
void main() {
  vec3 c = (texture(uFrom, vUv + vec2(-2, 0) * uStep).rgb + texture(uFrom, vUv + vec2(2, 0) * uStep).rgb + texture(uFrom, vUv + vec2(0, 2) * uStep).rgb + texture(uFrom, vUv + vec2(0, -2) * uStep).rgb) / 12.0;
  c += (texture(uFrom, vUv + uStep).rgb + texture(uFrom, vUv - uStep).rgb + texture(uFrom, vUv + vec2(1, -1) * uStep).rgb + texture(uFrom, vUv + vec2(-1, 1) * uStep).rgb) / 6.0;
  outColor = vec4(c * uShare, 1.0);
}`

const DEVELOP = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uFrom; uniform sampler2D uGlow; uniform float uColour; uniform float uFade; uniform float uExposure;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 c = texture(uFrom, vUv).rgb + texture(uGlow, vUv).rgb * 0.16;
  c = film(c * uExposure * uFade);
  float grey = dot(c, vec3(0.3, 0.56, 0.14));
  c = mix(vec3(grey), c, uColour);
  // The page's own ground, so the darkest sky here is the paper it sits on.
  c = max(c, vec3(0.0033, 0.0040, 0.0044));
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // Half a step of dither, so the long dark gradients of the sky do not band on an 8-bit screen.
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(c, 1.0);
}`

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SCREEN_VERTEX, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false })

const LEVELS = 5

export function createPicture(renderer: THREE.WebGLRenderer) {
  const light = (samples = 0) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0, generateMipmaps: false })
  const solid = light(4)
  solid.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
  const volume = light()
  const laid = light()
  const glow = Array.from({ length: LEVELS }, () => light())

  const lay = pass(LAY, { uScene: { value: solid.texture }, uVolume: { value: volume.texture }, uStep: { value: new THREE.Vector2() } })
  const down = pass(DOWN, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uFirst: { value: 0 } })
  const up = pass(UP, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uShare: { value: 1 } }, THREE.AdditiveBlending)
  const develop = pass(DEVELOP, { uFrom: { value: laid.texture }, uGlow: { value: glow[0]!.texture }, uColour: { value: 0 }, uFade: { value: 1 }, uExposure: { value: 1 } })

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lay as THREE.Material)
  quad.frustumCulled = false
  const stage = new THREE.Scene().add(quad)
  const eye = new THREE.Camera()

  function draw(material: THREE.Material, target: THREE.WebGLRenderTarget | null, layer = 0) {
    quad.material = material
    renderer.setRenderTarget(target, layer)
    renderer.render(stage, eye)
  }

  return {
    solid,
    volume,
    draw,
    materials: [lay, down, up, develop] as THREE.Material[],
    resize(width: number, height: number, share: number) {
      solid.setSize(width, height)
      laid.setSize(width, height)
      const w = Math.max(1, Math.round(width * share))
      const h = Math.max(1, Math.round(height * share))
      volume.setSize(w, h)
      lay.uniforms.uStep!.value.set(1 / w, 1 / h)
      glow.forEach((target, i) => target.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))))
    },
    /** From the two drawn layers to the canvas. */
    finish(colour: number, fade: number, exposure: number) {
      renderer.autoClear = false
      draw(lay, laid)
      let from: THREE.WebGLRenderTarget = laid
      glow.forEach((target, i) => {
        down.uniforms.uFrom!.value = from.texture
        down.uniforms.uStep!.value.set(1 / from.width, 1 / from.height)
        down.uniforms.uFirst!.value = i === 0 ? 1 : 0
        draw(down, target)
        from = target
      })
      for (let i = LEVELS - 1; i > 0; i--) {
        up.uniforms.uFrom!.value = glow[i]!.texture
        up.uniforms.uStep!.value.set(0.5 / glow[i]!.width, 0.5 / glow[i]!.height)
        up.uniforms.uShare!.value = 0.85
        draw(up, glow[i - 1]!)
      }
      develop.uniforms.uColour!.value = colour
      develop.uniforms.uFade!.value = fade
      develop.uniforms.uExposure!.value = exposure
      draw(develop, null)
      renderer.autoClear = true
    },
    dispose() {
      for (const target of [solid, volume, laid, ...glow]) target.dispose()
      solid.depthTexture?.dispose()
      for (const material of [lay, down, up, develop]) material.dispose()
      quad.geometry.dispose()
    },
  }
}
