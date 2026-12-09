'use client'

import { memo, useCallback, type KeyboardEvent } from 'react'

import { useI18n } from '@/i18n/useLocale'

import { useDocumentMode, type DocumentMode } from './DocumentMode'

const MODES: readonly DocumentMode[] = ['human', 'machine']

/** A person: a head and the line of the shoulders. */
function HumanGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
      <circle cx="8" cy="4.75" r="2.25" />
      <path d="M3.25 14c0-2.9 2.1-4.85 4.75-4.85S12.75 11.1 12.75 14" />
    </svg>
  )
}

/** A machine: a boxed head, an antenna, two eyes and a level mouth. */
function MachineGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2v2" />
      <rect x="3" y="4" width="10" height="8.5" rx="2" />
      <path d="M6.5 10.25h3M1.5 7.25v2.5M14.5 7.25v2.5" />
      <circle cx="6" cy="7.5" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="10" cy="7.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

const GLYPHS: Record<DocumentMode, () => React.JSX.Element> = { human: HumanGlyph, machine: MachineGlyph }

/**
 * Human or machine, as two glyphs in a hairline capsule at the foot of the page.
 *
 * It used to be a labelled pill fixed in the top corner, which made the least interesting
 * control on the page the first thing on it. Here it is a footer control: two icons and a
 * solid knob. The knob slides with a CSS transform, so nothing animates in JavaScript and
 * there is no motion library behind it. The names stay on the buttons for assistive tech and
 * in the tooltip, with the `m` shortcut beside them.
 */
export const ModeToggle = memo(function ModeToggle() {
  const { mode, setMode } = useDocumentMode()
  const { t } = useI18n()

  // A radio group moves with the arrow keys, as the platform's own radios do.
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      setMode(event.key === 'ArrowLeft' ? 'human' : 'machine')
    },
    [setMode],
  )

  return (
    <div
      role="radiogroup"
      aria-label={t.mode.group}
      onKeyDown={onKeyDown}
      className="relative inline-flex rounded-full border border-border p-0.5"
    >
      <span
        aria-hidden
        className={`absolute left-0.5 top-0.5 size-6 rounded-full bg-foreground transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          mode === 'machine' ? 'translate-x-6' : ''
        }`}
      />
      {MODES.map((option) => {
        const isActive = option === mode
        const Glyph = GLYPHS[option]

        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={t.mode[option]}
            title={`${t.mode[option]} · m`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => setMode(option)}
            className={`relative grid size-6 place-items-center rounded-full transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${
              isActive ? 'text-background' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Glyph />
          </button>
        )
      })}
    </div>
  )
})
