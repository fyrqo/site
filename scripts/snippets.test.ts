/**
 * The home page's code (content/snippets) and the config of every host (src/lib/hosts.ts) as one app, checked by
 * Fyrqo and by TypeScript with the options that `fyrqo build` asks for: what a visitor copies compiles.
 */
import { expect, test } from 'bun:test'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { HOSTS } from '../src/lib/hosts.ts'
import { projectFiles } from '../src/playground/project.ts'

const root = join(import.meta.dir, '..')

test('the samples of the home page and the config of every host compile as copied', () => {
  const dir = join(root, 'content', 'snippets')
  const files: Record<string, string> = {
    // What the samples leave to the reader.
    'src/lib/products.ts':
      "export const getProduct = async (id: string) => ({ id, name: 'Lamp', description: 'A lamp.' })\n",
  }
  for (const name of readdirSync(dir))
    files[name.slice(name.indexOf('@') + 1).replaceAll('__', '/')] = readFileSync(
      join(dir, name),
      'utf8',
    )
  for (const host of HOSTS) files[`hosts/${host.id}.config.ts`] = `${host.config}\n`
  const app = projectFiles('home', files, '0.0.0')
  const at = mkdtempSync(join(tmpdir(), 'home-'))
  try {
    for (const [file, text] of Object.entries(app)) {
      mkdirSync(dirname(join(at, file)), { recursive: true })
      writeFileSync(join(at, file), text.replace('"*.ts"', '"*.ts", "hosts"'))
    }
    symlinkSync(join(root, 'node_modules'), join(at, 'node_modules'))
    for (const command of [
      ['fyrqo', 'sync'],
      ['tsc', '-p', '.'],
    ]) {
      const { stdout, stderr } = Bun.spawnSync(['bun', 'x', '--no-install', ...command], {
        cwd: at,
      })
      expect(`${stdout}${stderr}`).not.toMatch(/error/i)
    }
  } finally {
    rmSync(at, { recursive: true, force: true })
  }
}, 60_000)
