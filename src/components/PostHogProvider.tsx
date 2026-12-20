'use client'

import { useEffect } from 'react'

/**
 * Analytics, loaded after the page is up. posthog-js is the largest script the site ships and
 * nothing on screen depends on it, so it is fetched once the browser is idle instead of
 * arriving with the scripts that hydrate the page. It records the pageview when it starts.
 */
export function PostHogProvider() {
  useEffect(() => {
    const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY
    if (!posthogKey) {
      console.warn('PostHog key is not configured, skipping initialization')
      return
    }

    let cancelled = false
    const start = () => {
      import('posthog-js')
        .then(({ default: posthog }) => {
          if (cancelled) return
          posthog.init(posthogKey, {
            api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
            ui_host: 'https://us.posthog.com',
            capture_exceptions: true,
            debug: process.env.NODE_ENV === 'development',
          })
        })
        .catch((error) => console.warn('PostHog unavailable:', error))
    }

    const hasIdle = typeof window.requestIdleCallback === 'function'
    const idle = hasIdle ? window.requestIdleCallback(start, { timeout: 4000 }) : window.setTimeout(start, 2000)

    return () => {
      cancelled = true
      if (hasIdle) window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
    }
  }, [])

  return null
}
