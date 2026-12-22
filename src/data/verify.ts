import { education, person, projectPath, projects, roles, studio } from './profile'

/**
 * Where each claim on this site can be checked somewhere else. Everything here is derived
 * from `profile.ts` and `content/projects.json`; nothing is typed in by hand, so the list
 * cannot claim a link the rest of the site does not already make.
 *
 * Read by the /contact page, llms.txt and the WebMCP data file, so all three say the same.
 */

export interface ProofLink {
  readonly label: string
  readonly url: string
}

export interface ProjectProof {
  readonly id: string
  readonly name: string
  readonly page: string
  readonly status: string
  readonly links: readonly ProofLink[]
}

const github = person.links.find((link) => link.label === 'GitHub')

/**
 * The registry page for a project's install command, when the command names a package on a
 * public registry. Only npm and Homebrew taps are recognised; anything else gets no link
 * rather than a guessed one.
 */
export function packagePage(install: string | undefined): ProofLink | undefined {
  if (!install) return undefined
  const npm = /\b(?:npm (?:i|install)(?: -g)?|npx) (@?[a-z0-9][\w.-]*(?:\/[\w.-]+)?)/i.exec(install)
  if (npm?.[1]) return { label: `npm: ${npm[1]}`, url: `https://www.npmjs.com/package/${npm[1]}` }
  const brew = /\bbrew install ([\w-]+)\/([\w-]+)\/([\w-]+)/.exec(install)
  if (brew?.[1] && brew[2]) {
    return { label: `Homebrew tap: ${brew[1]}/${brew[2]}`, url: `https://github.com/${brew[1]}/homebrew-${brew[2]}` }
  }
  return undefined
}

/** Projects with something to check. A retired one with no public source has nothing left to link. */
export function projectProofs(): ProjectProof[] {
  const proofs = projects.map((project) => {
    const pkg = packagePage(project.install)
    const links: ProofLink[] = project.url ? [{ label: project.linkLabel || 'Live', url: project.url }] : []
    if (project.source) links.push({ label: 'Source', url: project.source })
    if (pkg) links.push(pkg)
    return {
      id: project.id,
      name: project.name,
      page: `${person.site}${projectPath(project.id)}`,
      status: project.status,
      links,
    }
  })
  return proofs.filter((proof) => proof.links.length > 0)
}

/** Public profiles, in the order a reader would check them. */
export function profileProofs(voice: 'first' | 'third' = 'third'): ProofLink[] {
  return [
    ...(github
      ? [
          { label: 'GitHub profile, public repositories and contribution graph', url: github.url },
          { label: 'GitHub repositories', url: `${github.url}?tab=repositories` },
        ]
      : []),
    ...person.links.filter((link) => link.label !== 'GitHub').map((link) => ({ label: link.label, url: link.url })),
    ...person.elsewhere.map((link) => ({ label: link.label, url: link.url })),
    { label: `${studio.name} (studio ${voice === 'first' ? 'I' : 'he'} founded)`, url: studio.url },
  ]
}

/**
 * Employers and schools. The site's data holds no URL for any of them, so none is given;
 * a reader can check the history against the LinkedIn profile.
 * A withheld employer is left out entirely.
 */
export function historyClaims(): { readonly name: string; readonly claim: string }[] {
  return [
    ...roles
      .filter((role) => !role.withheld)
      .map((role) => ({ name: role.org, claim: `${role.title}, ${role.from} to ${role.until ?? 'present'}` })),
    ...education.map((entry) => ({
      name: entry.institution,
      claim: `${entry.credential}, ${entry.field}, ${entry.from} to ${entry.until}`,
    })),
  ]
}
