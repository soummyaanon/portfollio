'use client'

import { memo, useCallback } from 'react'
import { useTheme } from 'next-themes'

/**
 * The light/dark switch at the foot of the page.
 *
 * Built to cost nothing: no animation library, no icon package, no `mounted` state. The theme
 * is already on <html> before React hydrates (next-themes writes it from an inline script), so
 * which icon shows and which label is read are decided by CSS off that class, not by React
 * state. The server and client markup are identical, there is no hydration mismatch, and there
 * is no flash of the wrong icon. The only JavaScript that runs is the click.
 */
export const ThemeSwitch = memo(function ThemeSwitch() {
  const { setTheme } = useTheme()

  // Read the class at click time rather than subscribing to `resolvedTheme`: the button never
  // has to re-render when the theme changes, because nothing it renders depends on it.
  const toggle = useCallback(() => {
    setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
  }, [setTheme])

  return (
    <button
      type="button"
      onClick={toggle}
      className="group inline-flex items-center gap-2 underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal"
    >
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="size-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      >
        {/* Sun, shown in dark mode: the way out. */}
        <g className="hidden dark:inline">
          <circle cx="8" cy="8" r="3" />
          <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.06 1.06M11.54 11.54l1.06 1.06M3.4 12.6l1.06-1.06M11.54 4.46l1.06-1.06" />
        </g>
        {/* Moon, shown in light mode. */}
        <path className="dark:hidden" d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1Z" />
      </svg>
      <span className="group-hover:underline">
        <span className="hidden dark:inline">Light</span>
        <span className="dark:hidden">Dark</span>
      </span>
    </button>
  )
})
