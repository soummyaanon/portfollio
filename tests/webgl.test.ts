import { describe, expect, it } from 'vitest'

import { createStallWatch, isSoftwareRenderer } from '@/lib/webgl'

describe('software renderer detection', () => {
  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)',
    'Google SwiftShader',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Apple Software Renderer',
  ])('recognises %s', (name) => expect(isSoftwareRenderer(name)).toBe(true))

  it.each([
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)',
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Mesa Intel(R) UHD Graphics 620 (KBL GT2)',
    'Adreno (TM) 640',
    'Apple GPU',
    '',
  ])('leaves %s alone', (name) => expect(isSoftwareRenderer(name)).toBe(false))
})

describe('stall watch', () => {
  it('gives up after a sustained run of very slow frames', () => {
    const stalled = createStallWatch()
    expect([600, 600, 600].map(stalled)).toEqual([false, false, false])
    expect(stalled(600)).toBe(true)
  })

  it('ignores one long gap, such as coming back to a background tab', () => {
    const stalled = createStallWatch()
    expect([16, 90_000, 16, 16, 90_000, 16].some(stalled)).toBe(false)
  })
})
