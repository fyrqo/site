/**
 * Every `@prismora/*` import of the site names a Prismora package the site installs. Prismora 0.7 moved its other
 * packages into `@prismora/elements` (`@prismora/css` → `@prismora/elements/css`, `@prismora/theme` →
 * `@prismora/elements/theme`, …) and deprecated the old names, which this site no longer installs: an import of one,
 * even one that still resolves from a stale `node_modules`, fails here.
 *
 * Prismora's own list of the moved names is in `@prismora/cli` (`prismora doctor` checks it), not in the package the
 * site installs, so the test checks the names the site depends on instead.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')

/** The Prismora packages an import or a CSS `@import` names, with the file they are in. */
export function prismoraImports(text: string): string[] {
  const names: string[] = []
  for (const m of text.matchAll(
    /(?:\bfrom\s*|\bimport\s*\(?\s*|@import\s+(?:url\()?\s*)['"](@prismora\/[a-z0-9-]+)/g,
  ))
    names.push(m[1] as string)
  return names
}

/** The site's own source files (generated content and the synced docs are not the site's code; this file names
 * old packages on purpose). */
function sourceFiles(): string[] {
  const listed = Bun.spawnSync(['git', 'ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
  })
  return listed.stdout
    .toString()
    .split('\n')
    .filter(
      (f) =>
        /\.(?:[cm]?[jt]sx?|css)$/.test(f) &&
        !/^(?:content|src\/generated)\//.test(f) &&
        f !== 'scripts/prismora-imports.test.ts',
    )
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}
const installed = new Set(
  Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((n) =>
    n.startsWith('@prismora/'),
  ),
)

describe('Prismora imports', () => {
  test('finds the packages of imports, dynamic imports and CSS @imports', () => {
    // Built from parts, so that scanners of this repository (Prismora's usage report) do not take them for imports.
    const at = '@prismora'
    expect(
      prismoraImports(`import '${at}/css/foundation.css'
import { defineTheme } from "${at}/theme"
const tabs = () => import('${at}/elements/tabs')
@import "${at}/fonts/dm-sans.css";`),
    ).toEqual([`${at}/css`, `${at}/theme`, `${at}/elements`, `${at}/fonts`])
  })

  test('the names Prismora moved in 0.7 are not installed, so importing one fails', () => {
    for (const moved of ['css', 'theme', 'tokens', 'react'])
      expect(installed.has(`@prismora/${moved}`)).toBe(false)
  })

  test('every Prismora import of the site names a package it installs', () => {
    const wrong = sourceFiles().flatMap((file) =>
      prismoraImports(readFileSync(join(root, file), 'utf8'))
        .filter((name) => !installed.has(name))
        .map((name) => `${file}: ${name}`),
    )
    expect(wrong).toEqual([])
  })
})
