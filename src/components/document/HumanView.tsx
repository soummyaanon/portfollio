'use client'

import { Fragment } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import { formatMonth, projectPath, skills, studio, type Project, type Role } from '@/data/profile'
import { localizePath } from '@/i18n/config'
import type { Dictionary } from '@/i18n/dictionaries'
import { useI18n } from '@/i18n/useLocale'
import { Connective, Fact } from './Fact'
import { BenchRails } from './BenchRails'
import { HumanSpan } from './HumanSpan'
import { PortraitViewer } from './PortraitViewer'
import type { WorkbenchSlide } from './Workbench'
import { NeuralDecor } from '@/components/figures/neural/NeuralDecor'
import { SectionHead } from './SectionHead'
import { HeroCarousel } from './HeroCarousel'
import { WritingStack } from './WritingStack'
import { Disclosure, DisclosureMark } from './Disclosure'
import { ToolMark } from './ToolMark'
import { ThemeSwitch } from './ThemeSwitch'
import { ModeToggle } from './ModeToggle'
import { orgVeilClass } from './withheld'
import { Marquee } from '@/components/ui/marquee'
import type { PostSummary } from './types'
import { DitherField } from '@/components/dither/DitherField'

/**
 * The reading view: one vertical axis, three nested measures, and no hue at all.
 *
 * Everything that announces itself — the plate, the name, the section labels, the standing
 * facts — is centred on that axis. Everything that has to be *read* or *scanned* stays
 * flush left inside a centred column, because centred body copy gives every line a
 * different starting point and centred list rows destroy the alignment that makes a list
 * scannable. The symmetry is in the composition, not in the paragraphs.
 *
 * There are no cards anywhere on this page, and no colour. Structure is carried entirely
 * by hairlines, spacing, and type — greyscale forces every distinction to be made with
 * contrast, weight, and the switch between the grotesque and the machine face, which is
 * also what keeps it looking like an instrument rather than a brochure.
 */

function pad(value: number) {
  return String(value).padStart(2, '0')
}

/**
 * The verified mark beside the name, as it stands beside it on X: the one spot of colour the
 * masthead carries. Decoration for the heading, so it is hidden from the accessible name and
 * the name stays the whole of the h1.
 */
function VerifiedMark() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 22 22"
      className="size-[clamp(0.85rem,1.9vw,1.3rem)] shrink-0"
    >
      <circle cx="11" cy="11" r="6" fill="#fff" />
      <path
        fill="#1d9bf0"
        d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z"
      />
    </svg>
  )
}

function Masthead() {
  const {
    t,
    profile: { person },
  } = useI18n()

  return (
    // Top padding clears the fixed mode toggle, which owns the top-right corner. It is pulled
    // in tighter than the plate below it is tall: the plate grew, and it grew upward, because
    // sky is the one thing on this page that is worth more of the fold than the margin above
    // it was. The toggle still clears — the plate's mask has no ink within a rem of its edge.
    <header className="pt-[clamp(3rem,4.5vw,4.25rem)]">
      {/* The catalogued object at the centre of the plate is now the black hole itself, not a
          portrait: the chart is drawn around the one thing on it that bends everything else,
          and the name below is what the plate is evidence for. */}
      <HeroCarousel />

      {/* The byline sits on the same left edge as every section below it, so the page reads
          down one line from the name to the last row; only the sky above stays centred.

          One line, with the verified mark after it; the largest type on the site.
          The portrait rides at the far end of the name's line, where the dates sit in the
          rows below: the sky above belongs to the hole, and the face belongs with the byline. */}
      <div className="measure-column">
        {/* One hairline box holds the name and the face, so the two share a centre line and an
            edge instead of sitting at opposite ends of an open row. The box reaches outward by
            its own padding (see `.name-box`), so the name stays on the column's left edge. */}
        <div className="name-box flex items-center justify-between gap-[clamp(1rem,2.5vw,1.75rem)] border border-border">
          {/* The name is set in Latin in every language, in Geist Pixel Circle at its one weight (500):
              a synthesized bold would smear the dots, and negative tracking would make them touch. */}
          {/* One line, with the verified mark straight after it, as the name stands on X. Smaller
              than the display size the two-line setting had, so the line fits a phone. */}
          <div className="flex min-w-0 items-center gap-[clamp(0.375rem,0.9vw,0.75rem)]">
          <h1 lang="en" className="whitespace-nowrap font-pixel-circle text-[clamp(1rem,0.3rem+2.7vw,2rem)] font-medium leading-[0.95] tracking-normal text-foreground">
            <Fact id="person.given" className="shimmer-hover">{person.givenName}</Fact>
            {' '}
            <Fact id="person.family" className="shimmer-hover">{person.familyName}</Fact>
          </h1>
          <VerifiedMark />
          </div>
          {/* The empty stretch between the name and the face, drawn as a hatched cell of its
              own (the rails' hatch), so the box reads as three deliberate cells. */}
          <span aria-hidden className="hatch name-hatch">
            {/* In dots, after the GitHub profile card: densest beside the portrait. */}
            <DitherField shape="left" className="absolute inset-0 h-full w-full text-foreground" />
          </span>
          <div className="elevate size-[clamp(3.25rem,5.5vw,4.5rem)] shrink-0 overflow-hidden rounded-full bg-card ring-1 ring-border">
            <PortraitViewer
              avatar={person.avatar}
              name={person.name}
              openLabel={t.portrait.open(person.name)}
              closeLabel={t.portrait.close}
              className="h-full w-full rounded-full"
            />
          </div>
        </div>

        {/* Title, place, and a live count of how much of the universe's age humans have
            existed for. Tracking is dialled back on narrow screens so the row wraps between
            items, not inside one. */}
        <p className="field-label mt-[clamp(1.25rem,2.5vw,2rem)] flex flex-wrap items-center gap-x-3 gap-y-1 tracking-[0.16em] text-muted-foreground sm:tracking-[0.26em]">
          <Fact id="person.title" className="text-shimmer">{person.title}</Fact>
          <Connective>
            <span aria-hidden className="block h-2.5 w-px bg-border" />
          </Connective>
          {/* Said in the byline, not only in the lead, because the byline is what a reader
              (and a crawler) takes as the job line. The machine view carries it as the
              studio row, so it fades here rather than travelling. */}
          <Connective>{t.founderOf(studio.name)}</Connective>
          <Connective>
            <span aria-hidden className="block h-2.5 w-px bg-border" />
          </Connective>
          <span lang="hi" className="tracking-normal">
            <Fact id="person.location">{person.location}</Fact>
          </span>
          <Connective>
            <span aria-hidden className="block h-2.5 w-px bg-border" />
          </Connective>
          <HumanSpan describe={t.humanSpan.describe} />
        </p>

        {/* The lead is held to the prose measure, so no line runs long enough to be work to
            read, and set ragged-right from the column's left edge like the rest of the page.

            The whole sentence is set in Geist Pixel. The face has a single weight, so the focus
            terms are emphasised by contrast alone: full white with the shimmer pass, while the
            sentence around them sits at 70%. */}
        <p className="mt-[clamp(2rem,4vw,3rem)] max-w-[var(--measure-prose)] text-pretty font-pixel text-lead leading-[1.6] text-foreground/70">
          <Connective>{t.lead.before}</Connective>
          {person.focus.map((item, at) => (
            <Fragment key={item}>
              {at > 0 && <Connective>{separator(at, person.focus.length, t.list)}</Connective>}
              <Fact
                id={`person.focus.${at}`}
                className={`text-shimmer text-foreground ${SHIMMER_DELAY[at] ?? ''}`}
              >
                {item}
              </Fact>
            </Fragment>
          ))}
          <Connective>{t.lead.afterFocus}</Connective>
          {person.interests.map((item, at) => (
            <Fragment key={item}>
              {at > 0 && <Connective>{separator(at, person.interests.length, t.list)}</Connective>}
              <Fact id={`person.interest.${at}`} className="shimmer-hover">{item}</Fact>
            </Fragment>
          ))}
          <Connective>{t.lead.afterInterests}</Connective>
          <Connective>{t.lead.beforeStudio}</Connective>
          <a
            href={studio.url}
            target="_blank"
            rel="noopener"
            className="text-foreground underline decoration-signal/50 decoration-1 underline-offset-[6px] transition-colors hover:decoration-signal"
          >
            <Fact id="studio.name" className="shimmer-hover">{studio.name}</Fact>
          </a>
          <Connective>{t.lead.afterStudio}</Connective>
        </p>
      </div>
    </header>
  )
}

/** The shimmer reaches each focus term in turn, so the light reads as one pass along the line. */
const SHIMMER_DELAY = ['[--shimmer-delay:0ms]', '[--shimmer-delay:350ms]', '[--shimmer-delay:700ms]']

/** What goes before item `at` of a list read as prose: "a and b", "a, b, and c". */
function separator(at: number, length: number, list: Dictionary['list']) {
  if (at < length - 1) return list.comma
  return length > 2 ? list.serialAnd : list.and
}

/**
 * Who, what, when — the three facts every role has, on one line: the employer, the title in a
 * lighter voice beside it, and the dates against the right edge. The title wraps under the
 * name when the line is too short for both.
 */
function RoleHeading({ role, open }: { readonly role: Role; readonly open?: boolean }) {
  const { t } = useI18n()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6">
      <div className="flex min-w-0 items-baseline gap-3">
        {/* The affordance is drawn only when there is something behind it. A row with no
            write-up yet keeps the same indent so the column of names stays straight. */}
        {open === undefined ? (
          <span aria-hidden className="block size-2.5 shrink-0" />
        ) : (
          <DisclosureMark open={open} />
        )}
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h3 className="font-display text-body font-semibold leading-snug text-foreground">
            <Fact id={`role.${role.id}.org`} className={orgVeilClass(role)}>
              {role.org}
            </Fact>
          </h3>
          <p className="text-fine font-light text-muted-foreground">
            <Fact id={`role.${role.id}.title`}>{role.title}</Fact>
          </p>
        </span>
      </div>

      <p className="field-label text-right tracking-[0.08em] text-muted-foreground">
        <Fact id={`role.${role.id}.from`}>{formatMonth(role.from, t.months)}</Fact>
        <Connective>{' — '}</Connective>
        <Fact id={`role.${role.id}.until`}>
          {role.until ? formatMonth(role.until, t.months) : <span className="glow-text">{t.present}</span>}
        </Fact>
      </p>
    </div>
  )
}

/**
 * At rest: who, what, when. The description and the stack are one click away — unless the
 * role has neither, in which case the row is static rather than a button that opens onto
 * nothing.
 */
function RoleRow({ role }: { readonly role: Role }) {
  const { t } = useI18n()
  const detail = role.summary || role.location || role.stack?.length

  if (!detail) {
    return (
      <div className="py-4">
        <RoleHeading role={role} />
      </div>
    )
  }

  return (
    <Disclosure className="py-4" summary={(open) => <RoleHeading role={role} open={open} />}>
      <div className="pb-1 pl-[calc(0.625rem+0.75rem)] pt-3">
        {role.summary && (
          <p className="max-w-[62ch] text-fine font-light leading-[1.6] text-foreground/80">
            {role.summary}
          </p>
        )}
        {role.location && (
          <p className="mt-[var(--space-tight)] text-caption text-muted-foreground">
            {role.location}
            {role.remote ? ` · ${t.remote}` : ''}
          </p>
        )}
        {role.stack && role.stack.length > 0 && (
          <p className="mt-[var(--space-hairline)] text-caption text-muted-foreground/90">
            {role.stack.join(' · ')}
          </p>
        )}
      </div>
    </Disclosure>
  )
}

function Work() {
  const {
    t,
    profile: { roles },
  } = useI18n()

  return (
    <section id="work" className="mt-[var(--space-section)] scroll-mt-8">
      <SectionHead index="01" label={t.sections.work} note={pad(roles.length)} />

      <ol className="measure-column mt-[var(--space-group)] divide-y divide-border/60">
        {roles.map((role) => (
          <li key={role.id}>
            <RoleRow role={role} />
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Set like a Work row — who and what on the left, when on the right — with the emblem in the mark's place. */
function Education() {
  const {
    t,
    profile: { education },
  } = useI18n()

  return (
    <section id="education" className="mt-[var(--space-section)] scroll-mt-8">
      <SectionHead index="03" label={t.sections.education} />

      {/* One line per entry, in the Work section's voice: a small emblem, the institution, the
          credential in a lighter voice beside it and the years on the right; the focus sits
          quietly underneath. */}
      <ol className="measure-column mt-[var(--space-group)] divide-y divide-border/60">
        {education.map((entry) => (
          <li key={entry.id} className="py-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6">
              <div className="flex min-w-0 items-baseline gap-3">
                {entry.logo && (
                  <span className="mt-px size-[1.375rem] shrink-0 self-start overflow-hidden rounded-full ring-1 ring-border grayscale">
                    <Image src={entry.logo} alt={t.emblemAlt(entry.institution)} width={44} height={44} className="h-full w-full object-cover" />
                  </span>
                )}
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h3 className="font-display text-body font-semibold leading-snug text-foreground">
                    <Fact id={`education.${entry.id}.institution`}>{entry.institution}</Fact>
                  </h3>
                  <p className="text-fine font-light text-muted-foreground">
                    <Fact id={`education.${entry.id}.credential`}>{entry.credential}</Fact>
                    <Connective>{`, ${entry.field}`}</Connective>
                  </p>
                </span>
              </div>

              <p className="field-label text-right tracking-[0.08em] text-muted-foreground">
                {/* Years only: it is a two-year programme, and the months add nothing to that. */}
                {entry.from.slice(0, 4)} — {entry.until.slice(0, 4)}
              </p>
            </div>
            <p className={`mt-1.5 text-caption font-light text-muted-foreground/90 ${entry.logo ? 'pl-[calc(1.375rem+0.75rem)]' : ''}`}>
              {entry.focus.join(' · ')}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/**
 * A hairline-boxed tag rather than a coloured word. With one hue on the page there is no
 * "amber means unfinished" available, so the status has to be legible as a shape: a rule
 * around it says this is a stamp on the record, not part of the sentence.
 */
function ProjectStatus({ status }: { readonly status: Project['status'] }) {
  const { t } = useI18n()

  if (status === 'live') return null
  return (
    <span className="field-label shrink-0 border border-border px-1.5 py-[0.15rem] leading-none text-muted-foreground">
      {status === 'retired' ? t.retired : status === 'experimental' ? t.experimental : t.inDevelopment}
    </span>
  )
}

/** Where a project lives, as the bar of a browser window would show it. */
function hostOf(url: string) {
  try {
    const { host, pathname } = new URL(url)
    const bare = host.replace(/^www\./, '')
    // A package or a release page is named by its path, not by the registry it sits on.
    if (bare === 'github.com' || bare === 'npmjs.com') return `${bare}${pathname.split('/').slice(0, 3).join('/')}`
    return bare
  } catch {
    return url
  }
}

/**
 * One project as a window onto it: a bar with its address, the interface itself, and the
 * name and line under it. Screenshots sit in greyscale like the rest of the page and take
 * their colour back when the card is pointed at, which is the one place colour is allowed in,
 * because it is the product's own. A project with nothing to show gets the rails' hatch.
 */
function ProjectCard({
  project,
  index,
}: {
  readonly project: Project
  readonly index: number
}) {
  const { t } = useI18n()
  const href = project.url ?? projectPath(project.id)

  return (
    <li className="bg-background">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="project-card group relative flex h-full flex-col focus-visible:outline-none"
      >
        {/* Viewfinder corners: they close in and lock on the card that has hover or focus. */}
        <span aria-hidden className="project-focus" />
        <span className="flex h-7 items-center gap-1.5 border-b border-border px-3">
          {[0, 1, 2].map((dot) => (
            <span key={dot} aria-hidden className="size-1.5 rounded-full bg-border transition-colors group-hover:bg-muted-foreground/60" />
          ))}
          <span className="field-label ml-2 min-w-0 truncate tracking-[0.06em] normal-case text-muted-foreground/90">
            {hostOf(href)}
          </span>
          <ArrowUpRight
            aria-hidden
            className="ml-auto size-3 shrink-0 text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-glow group-focus-visible:text-glow"
          />
        </span>

        {/* Clipped, not `overflow: hidden`: a hidden box is a scroll container, and the screenshot's
            parallax would then measure itself against this window instead of the page. */}
        <span className="relative block aspect-[16/10] overflow-clip border-b border-border">
          {project.image ? (
            <Image
              src={project.image}
              alt={t.interfaceAlt(project.name)}
              fill
              className="project-shot object-cover object-top"
              sizes="(max-width: 640px) 100vw, 23rem"
            />
          ) : (
            <span className="project-hatch absolute inset-0 grid place-items-center">
              <span className="border border-border bg-background px-3 py-1.5 font-display text-fine text-foreground">
                {project.name}
              </span>
            </span>
          )}
        </span>

        <span className="flex flex-1 flex-col p-[clamp(0.875rem,2vw,1.25rem)]">
          <span className="flex items-baseline gap-3">
            <span className="field-label text-muted-foreground/90 transition-colors duration-300 group-hover:text-glow group-focus-visible:text-glow">
              {pad(index + 1)}
            </span>
            <span className="min-w-0 font-pixel text-title leading-[1.1] text-foreground">
              <Fact id={`project.${project.id}.name`}>{project.name}</Fact>
            </span>
            <span className="ml-auto">
              <ProjectStatus status={project.status} />
            </span>
          </span>
          <span className="mt-1.5 block pl-[calc(1.5ch+0.75rem)] text-fine text-muted-foreground">
            <Fact id={`project.${project.id}.tagline`}>{project.tagline}</Fact>
          </span>
          <span className="mt-[var(--space-tight)] block pl-[calc(1.5ch+0.75rem)] text-caption leading-[1.55] text-muted-foreground/90 line-clamp-3">
            {project.summary}
          </span>
        </span>
      </a>
    </li>
  )
}

/**
 * A boxed two-by-two grid: the cells share one hairline, the way the rails and section lines do,
 * and every card is the same size so four projects stay compact. Only the featured projects are
 * here; the last cell of the box is the way through to every project.
 */
function Projects() {
  const {
    locale,
    t,
    profile: { projects },
  } = useI18n()
  // Picked in the CMS with the "featured" switch, in the order of the project list.
  const featured = projects.filter((project) => project.featured)

  return (
    <section id="projects" className="mt-[var(--space-section)] scroll-mt-8">
      <SectionHead index="04" label={t.sections.selectedWork} note={pad(featured.length)} />

      <div className="measure-column mt-[var(--space-group)] border border-border bg-border">
        <ol className="grid gap-px sm:grid-cols-2">
          {featured.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} />
          ))}
        </ol>
        <Link
          href={localizePath('/projects/', locale)}
          className="group mt-px flex items-center justify-between gap-4 bg-background px-[clamp(0.875rem,2vw,1.25rem)] py-4 transition-colors hover:bg-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
        >
          <span className="field-label tracking-[0.2em] text-foreground">{t.seeAllProjects}</span>
          <span className="flex items-center gap-3">
            <span className="field-label text-muted-foreground">{t.entries(pad(projects.length))}</span>
            <ArrowUpRight
              aria-hidden
              className="size-3.5 rotate-45 text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:text-glow"
            />
          </span>
        </Link>
      </div>
    </section>
  )
}

/**
 * Two rails of tools running in opposite directions.
 *
 * A marquee is usually decoration bolted onto a list. Here it *is* the list: every tool keeps
 * its name beside its mark, because a row of bare logos is a quiz and it is invisible to every
 * crawler and language model that reads this page. Counter-rotation is what stops two parallel
 * rails reading as one block sliding sideways.
 *
 * Only tools ride the rails. The group labels used to travel in the stream too, which meant a
 * reader scanning past caught the word "AI" as often as the name of anything — a category is
 * not a tool, and interleaving the two made the list look padded. The taxonomy is not lost: it
 * is still in the data, and the machine view prints these grouped under their field keys, which
 * is the rendering where a label is the point.
 *
 * Hovering stops it, so a name that catches your eye can actually be read.
 */
function Skills() {
  const { t } = useI18n()
  // Languages and frameworks on the top rail, everything else on the bottom. Split by
  // count rather than meaning would leave one rail short enough to show a seam.
  const rails = [skills.slice(0, 2), skills.slice(2)]

  return (
    <section id="tools" className="mt-[var(--space-section)] scroll-mt-8">
      <SectionHead index="05" label={t.sections.tools} />

      {/* The fade is a mask, not two gradient overlays: it works over any background, so it
          survives a theme flip without a second pair of elements tinted the other way. */}
      <div className="measure-column mt-[var(--space-group)] [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)] motion-reduce:overflow-x-auto motion-reduce:[mask-image:none]">
        {rails.map((groups, index) => (
          <Marquee
            key={groups[0]?.id ?? index}
            reverse={index === 1}
            pauseOnHover
            className="[--duration:52s] [--gap:2.25rem] py-1.5"
          >
            {groups.flatMap((group) =>
              group.items.map((item) => (
                <span key={item} className="tool-item">
                  <ToolMark name={item} />
                </span>
              )),
            )}
          </Marquee>
        ))}
      </div>
    </section>
  )
}

function Writing({ posts }: { readonly posts: readonly PostSummary[] }) {
  const { locale, t } = useI18n()
  if (posts.length === 0) return null

  return (
    <section id="writing" className="mt-[var(--space-section)] scroll-mt-8">
      <SectionHead index="06" label={t.sections.writing} note={pad(posts.length)} />
      {/* Title, date and a two-line excerpt. The full excerpts and tags live on /blogs, where
          the list is the whole point of the page rather than one section of it. The pieces are
          written in English whatever the page around them is in. */}
      <WritingStack posts={posts} dateLocale={t.writingPage.dateLocale} postLang={locale === 'en' ? undefined : 'en'} />
    </section>
  )
}

/**
 * The site's own pages beyond the dock: where to get in touch and check the claims above,
 * what the site exposes to agents, and the privacy notice. Plain links in the static HTML,
 * so a crawler on the homepage finds them. English in both languages: these pages are.
 */
const SITE_LINKS = [
  { href: '/about/', label: 'About' },
  { href: '/hire/', label: 'Hire' },
  { href: '/contact/', label: 'Contact & verify' },
  { href: '/developers/', label: 'Developers & agents' },
  { href: '/privacy/', label: 'Privacy' },
] as const

function SiteLinks() {
  const { locale } = useI18n()

  return (
    <nav aria-label="Site" lang={locale === 'en' ? undefined : 'en'} className="relative z-10 measure-column mt-[var(--space-section)]">
      {/* Each link carries its own vertical padding, so rows that wrap on a phone stay 24px+ tap
          targets; the list gives it back outside, so nothing around it moves. */}
      <ul className="field-label -my-1.5 flex flex-wrap justify-center gap-x-6 text-muted-foreground">
        {SITE_LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="inline-block py-1.5 underline-offset-4 transition-colors hover:text-foreground hover:underline">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      {/* The page's two switches, the reader's own settings rather than places to go, set a
          step below the links: how it looks, and who it is written for. */}
      <div className="field-label mt-5 flex items-center justify-center gap-5 text-muted-foreground">
        <ThemeSwitch />
        <span aria-hidden className="block h-3 w-px bg-border" />
        <ModeToggle />
      </div>
    </nav>
  )
}

export function HumanView({
  posts,
  contributions,
}: {
  readonly posts: readonly PostSummary[]
  readonly contributions?: React.ReactNode
  /** Accepted but not drawn: the figure carousel gave way to the network as a decoration. */
  readonly workbench?: readonly WorkbenchSlide[]
}) {
  return (
    <div data-hatch className="bench measure-page pb-[var(--space-foot)]">
      <BenchRails />
      {/* Two column guides either side of the reading column, behind everything. Scenery. */}
      <div aria-hidden className="bench-guides" />
      <Masthead />
      <Work />
      {contributions && <div className="mt-[var(--space-section)]">{contributions}</div>}
      <Education />
      <Projects />
      <Skills />
      <Writing posts={posts} />
      {/* Scenery behind the closing links, not a section of the page. */}
      <NeuralDecor />
      <SiteLinks />
    </div>
  )
}
