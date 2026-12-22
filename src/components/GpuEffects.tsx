'use client'

import { useEffect } from 'react'

import { hasGpu } from '@/lib/webgl'

/**
 * Marks <html> with `data-gpu` once a GPU is known to be there. The stylesheet runs the moving
 * grain and the edge blur only under that mark: a GPU composites them for nothing, but drawn on
 * the CPU they take seconds of every load, and the page waits behind them.
 */
export function GpuEffects() {
  useEffect(() => {
    void hasGpu().then((gpu) => {
      if (gpu) document.documentElement.dataset.gpu = ''
    })
  }, [])

  return null
}
