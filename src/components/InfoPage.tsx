import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { BenchRails } from '@/components/document/BenchRails'

/**
 * The plain text pages (/developers, /contact, /privacy): one column, a title, a lead, and
 * sections of labelled rows. Server components only, so every word is in the static HTML.
 */

export function InfoPage({
  title,
  lead,
  children,
}: {
  readonly title: string
  readonly lead: React.ReactNode
  readonly children: React.ReactNode
}) {
  return (
    <main className="bench measure-page pb-[var(--space-foot)] pt-[clamp(2.5rem,6vw,5rem)]">
      <BenchRails />
      <Link
        href="/"
        className="group inline-flex items-center gap-2 text-caption uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
        Home
      </Link>

      <header className="mt-[var(--space-group)] border-b border-border pb-[var(--space-section)]">
        <h1 className="font-display text-display leading-[0.9] tracking-[-0.02em] text-foreground">{title}</h1>
        <div className="mt-[var(--space-group)] max-w-[60ch] text-lead leading-[1.5] text-foreground/85">{lead}</div>
      </header>

      {children}
    </main>
  )
}

export function Section({ id, title, children }: { readonly id: string; readonly title: string; readonly children: React.ReactNode }) {
  return (
    <section id={id} className="mt-[var(--space-section)]">
      <h2 className="field-label tracking-[0.26em] text-muted-foreground">{title}</h2>
      <div className="mt-[var(--space-group)]">{children}</div>
    </section>
  )
}

export function Rows({ children }: { readonly children: React.ReactNode }) {
  return <ul className="border-t border-border">{children}</ul>
}

export function Row({
  label,
  detail,
  href,
  external,
}: {
  readonly label: string
  readonly detail: string
  readonly href?: string
  readonly external?: boolean
}) {
  const name = <span className="font-display text-body text-foreground underline-offset-4 group-hover:underline">{label}</span>
  const body = <span className="text-body text-muted-foreground">{detail}</span>
  const className = 'group grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6'

  return (
    <li className="border-b border-border">
      {href ? (
        <a href={href} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {name}
          {body}
        </a>
      ) : (
        <div className={className}>
          <code className="font-mono text-body text-foreground">{label}</code>
          {body}
        </div>
      )}
    </li>
  )
}

export function Prose({ children }: { readonly children: React.ReactNode }) {
  return <div className="max-w-[60ch] space-y-4 text-body leading-[1.6] text-foreground/85">{children}</div>
}
