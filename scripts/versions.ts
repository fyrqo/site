/**
 * Which older Fyrqo minors get their own docs (`/docs/v0.6/…`), derived from the core repo's release tags.
 * Pure functions, so scripts/versions.test.ts can check them without the network.
 */

/**
 * The oldest minor with its own docs. 0.5 is where the current era starts (the core roadmap's "0.5–0.8: App
 * targets"): typed routes and `href` landed in 0.5, and the 0.5 and 0.6 docs still describe the API an app
 * written then uses. 0.2–0.4 are the early, fast-moving releases; reading their docs would mislead more than
 * help. Raising it drops a version from the site; nothing else needs to change.
 */
export const OLDEST_DOCS_MINOR = '0.5'

/** One older minor and the release its docs come from (the newest patch of it). */
export interface Release {
  minor: string
  version: string
}

/** What scripts/sync-docs.ts writes to content/versions.json for scripts/build-content.ts. */
export interface VersionsManifest {
  older: Release[]
}

const parts = (version: string): number[] =>
  (/^(\d+)\.(\d+)(?:\.(\d+))?/.exec(version) ?? []).slice(1).map((n) => Number(n ?? 0))

/** Compares two versions (`0.6.1`) or minors (`0.6`) numerically: negative when `a` is older. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < 3; i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d) return d
  }
  return 0
}

/** `0.6.1` → `0.6`. */
export const minorOfVersion = (version: string): string => parts(version).slice(0, 2).join('.')

/** The released versions in `git ls-remote --tags <core> 'fyrqo@*'` output: `fyrqo@X.Y.Z` tags, no prereleases. */
export function parseTags(lsRemote: string): string[] {
  const versions = new Set<string>()
  for (const line of lsRemote.split('\n')) {
    const v = /\trefs\/tags\/fyrqo@(\d+\.\d+\.\d+)$/.exec(line.trim().replace(/\^\{\}$/, ''))?.[1]
    if (v) versions.add(v)
  }
  return [...versions].sort(compareVersions)
}

/**
 * The minors older than `installed` and not older than `oldest`, newest first, each with its newest release.
 * When 0.8 is installed, 0.7 joins the list by itself.
 */
export function olderReleases(
  versions: readonly string[],
  installed: string,
  oldest: string = OLDEST_DOCS_MINOR,
): Release[] {
  const current = minorOfVersion(installed)
  const newest = new Map<string, string>()
  for (const version of versions) {
    const minor = minorOfVersion(version)
    if (compareVersions(minor, current) >= 0 || compareVersions(minor, oldest) < 0) continue
    const seen = newest.get(minor)
    if (!seen || compareVersions(version, seen) > 0) newest.set(minor, version)
  }
  return [...newest]
    .map(([minor, version]) => ({ minor, version }))
    .sort((a, b) => compareVersions(b.minor, a.minor))
}

/** Establish a stable tie-breaker for equal guide orders and the first appearance of archived sections. */
export function guideFiles(entries: readonly string[]): string[] {
  return entries.filter((name) => name.endsWith('.md')).sort()
}
