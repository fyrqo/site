import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Dependency specs that name a folder on one machine: they install nowhere else. */
const LOCAL = /^(file:|link:|\/|\.\.?\/)/

/** The dependencies of package.json whose spec is a local path, as `name: spec`. */
export function localSpecs(pkg: unknown): string[] {
  const out: string[] = []
  if (typeof pkg !== 'object' || pkg === null) return out
  for (const field of [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
  ]) {
    const deps: unknown = Reflect.get(pkg, field)
    if (typeof deps !== 'object' || deps === null) continue
    for (const [name, spec] of Object.entries(deps))
      if (typeof spec === 'string' && LOCAL.test(spec)) out.push(`${name}: ${spec}`)
  }
  return out
}

test('local dependency specs are found', () => {
  expect(
    localSpecs({
      dependencies: { a: 'file:/x', b: '^1.0.0', c: 'link:c' },
      devDependencies: { d: '../d', e: 'npm:e@1' },
    }),
  ).toEqual(['a: file:/x', 'c: link:c', 'd: ../d'])
})

// Working against an unreleased package with a local path is fine on one machine; CI (and so every push) must install
// what the registry serves.
test.if(Boolean(process.env.CI))('no dependency is a local path in CI', () => {
  const pkg: unknown = JSON.parse(readFileSync(join(import.meta.dir, '..', 'package.json'), 'utf8'))
  // The core workflow replaces just this dependency in scripts/link-core.ts.
  expect(localSpecs(pkg)).toEqual(process.env.FYRQO_FROM === 'core' ? ['fyrqo: link:fyrqo'] : [])
})

test('the installed Prismora packages come from one release', () => {
  const versions = ['elements', 'fonts', 'icons'].map((name) => {
    const pkg: unknown = JSON.parse(
      readFileSync(
        join(import.meta.dir, '..', 'node_modules', '@prismora', name, 'package.json'),
        'utf8',
      ),
    )
    if (!pkg || typeof pkg !== 'object' || !('version' in pkg) || typeof pkg.version !== 'string')
      throw new Error(`No version for @prismora/${name}`)
    return pkg.version
  })
  expect(new Set(versions).size).toBe(1)
})

/** What a `package.json` asks for of a package, among its dependencies and those for development. */
function asked(file: string, name: string): string | undefined {
  const pkg: unknown = JSON.parse(readFileSync(join(import.meta.dir, '..', file), 'utf8'))
  if (typeof pkg !== 'object' || pkg === null) return
  for (const field of ['dependencies', 'devDependencies']) {
    const deps: unknown = Reflect.get(pkg, field)
    const spec: unknown =
      typeof deps === 'object' && deps !== null ? Reflect.get(deps, name) : undefined
    if (typeof spec === 'string') return spec
  }
}

// The playground runs the framework's compiler in the browser. With another version here, two parsers would be
// installed, and the page would load the one that the compiler was not made for.
test('the playground has the parser that the framework asks for', () => {
  const wanted = asked('node_modules/fyrqo/package.json', 'oxc-parser')
  expect(wanted).toBeDefined()
  expect(asked('package.json', 'oxc-parser')).toBe(wanted)
  expect(asked('package.json', '@oxc-parser/binding-wasm32-wasip1')).toBe(
    wanted?.replace(/^\^/, ''),
  )
})

// GitHub knows `dependency-type` in a group for bundler, composer, mix, maven, npm and pip, not for Bun
// (docs.github.com, "Dependabot options reference"), so a Bun group takes its packages by name. A package belongs to
// the first group that it matches.
test('Dependabot groups the Bun packages by name, and every package is in the right group', () => {
  const field = (from: unknown, key: string): unknown =>
    typeof from === 'object' && from !== null ? Reflect.get(from, key) : undefined
  const file = readFileSync(join(import.meta.dir, '..', '.github', 'dependabot.yml'), 'utf8')
  const updates = field(Bun.YAML.parse(file), 'updates')
  const bun = Array.isArray(updates)
    ? updates.find((u: unknown) => field(u, 'package-ecosystem') === 'bun')
    : undefined
  const groups = Object.entries(field(bun, 'groups') ?? {})
  expect(groups.filter(([, group]) => field(group, 'dependency-type')).map(([id]) => id)).toEqual(
    [],
  )
  // A `*` stands for any text, a slash too (`@prismora/*`, `*`).
  const like = (pattern: string, name: string) =>
    new RegExp(`^${pattern.split('*').map(RegExp.escape).join('.*')}$`).test(name)
  const matches = (list: unknown, name: string) =>
    Array.isArray(list) && list.some((pattern) => like(String(pattern), name))
  const groupOf = (name: string) =>
    groups.find(
      ([, group]) =>
        // A group with no patterns takes every package.
        (field(group, 'patterns') === undefined || matches(field(group, 'patterns'), name)) &&
        !matches(field(group, 'exclude-patterns'), name),
    )?.[0]
  expect(groupOf('fyrqo')).toBe('fyrqo')
  expect(groupOf('@prismora/elements')).toBe('prismora')
  const pkg: unknown = JSON.parse(readFileSync(join(import.meta.dir, '..', 'package.json'), 'utf8'))
  const tools = Object.keys(field(pkg, 'devDependencies') ?? {})
  expect(tools.length).toBeGreaterThan(0)
  expect(tools.filter((name) => groupOf(name) !== 'tooling')).toEqual([])
})
