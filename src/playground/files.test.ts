import { describe, expect, test } from 'bun:test'
import {
  copyOf,
  followRename,
  kindOf,
  lastPage,
  nameProblem,
  namesIn,
  removed,
  renamed,
  shown,
  treeOf,
  urlOf,
} from './files.ts'

const files = {
  'src/routes/+page.tsx': 'home',
  'src/routes/posts/[slug]/+page.tsx': 'post',
  'src/components/Counter.tsx': 'counter',
  'src/app.css': 'css',
  'fyrqo.config.ts': 'config',
}

describe('the playground file tree', () => {
  test('src is its top; folders first, then files, by name', () => {
    const tree = treeOf(files, ['src/stores'])
    expect(tree.map((e) => e.name)).toEqual([
      'components',
      'routes',
      'stores',
      'app.css',
      'fyrqo.config.ts',
    ])
    const routes = tree.find((e) => e.name === 'routes')
    expect(routes?.children.map((e) => e.path)).toEqual([
      'src/routes/posts',
      'src/routes/+page.tsx',
    ])
    expect(routes?.children[0]?.children[0]?.children[0]?.path).toBe(
      'src/routes/posts/[slug]/+page.tsx',
    )
    expect(shown('src/routes/+page.tsx')).toBe('routes/+page.tsx')
    expect(shown('fyrqo.config.ts')).toBe('fyrqo.config.ts')
  })

  test('names: route folders and files are valid, paths and duplicates are not', () => {
    for (const ok of ['+page.tsx', '[slug]', '[...rest]', '[[lang]]', '(admin)', 'app.css', '@x'])
      expect(nameProblem(ok, [])).toBe('')
    for (const bad of ['', 'a/b', '..', '.', '[slug', 'a b', '[1x]', 'x?'])
      expect(nameProblem(bad, [])).not.toBe('')
    expect(nameProblem('+page.tsx', namesIn('src/routes', files, []))).toContain('there already')
    expect(namesIn('src/routes', files, []).sort()).toEqual(['+page.tsx', 'posts'])
  })

  test('a folder rename moves everything inside it; a delete removes it all', () => {
    const r = renamed(files, ['src/routes/posts/empty'], 'src/routes/posts', 'src/routes/articles')
    expect(Object.keys(r.files)).toContain('src/routes/articles/[slug]/+page.tsx')
    expect(Object.keys(r.files)).not.toContain('src/routes/posts/[slug]/+page.tsx')
    expect(r.folders).toEqual(['src/routes/articles/empty'])
    // A name that only starts like the folder is not inside it.
    expect(
      Object.keys(renamed({ 'src/routes/postscript.ts': '' }, [], 'src/routes/posts', 'x').files),
    ).toEqual(['src/routes/postscript.ts'])
    const d = removed(files, ['src/routes/posts/empty'], 'src/routes/posts')
    expect(Object.keys(d.files)).not.toContain('src/routes/posts/[slug]/+page.tsx')
    expect(d.folders).toEqual([])
  })

  test('the last page cannot go', () => {
    expect(lastPage(files, 'src/routes/posts')).toBe(false)
    expect(lastPage(files, 'src/routes')).toBe(true)
    expect(lastPage({ 'src/routes/+page.tsx': '' }, 'src/routes/+page.tsx')).toBe(true)
    expect(lastPage(files, 'src/app.css')).toBe(false)
  })

  test('a copy takes a free name beside the file', () => {
    expect(copyOf('src/components/Counter.tsx', files, [])).toBe('src/components/Counter-copy.tsx')
    expect(
      copyOf('src/components/Counter.tsx', { ...files, 'src/components/Counter-copy.tsx': '' }, []),
    ).toBe('src/components/Counter-copy-2.tsx')
    expect(copyOf('fyrqo.config.ts', {}, [])).toBe('fyrqo-copy.config.ts')
  })

  test("a copy never takes a folder's name", () => {
    // An empty folder, and one that holds a file: either would share its path with the copy.
    expect(copyOf('src/components/Counter.tsx', files, ['src/components/Counter-copy.tsx'])).toBe(
      'src/components/Counter-copy-2.tsx',
    )
    expect(copyOf('src/x', { 'src/x': '', 'src/x-copy/a.ts': '' }, [])).toBe('src/x-copy-2')
  })

  test('renaming a route folder moves the preview with it', () => {
    expect(urlOf('src/routes')).toBe('/')
    expect(urlOf('src/routes/(admin)/posts')).toBe('/posts')
    expect(urlOf('src/routes/posts/[slug]')).toBeUndefined()
    expect(urlOf('src/components')).toBeUndefined()
    expect(followRename('/posts/hello?x=1', 'src/routes/posts', 'src/routes/articles')).toBe(
      '/articles/hello?x=1',
    )
    expect(followRename('/postscript', 'src/routes/posts', 'src/routes/articles')).toBeUndefined()
    expect(followRename('/', 'src/routes/posts', 'src/routes/articles')).toBeUndefined()
  })

  test('icons by kind', () => {
    expect(kindOf('src/routes/+page.tsx')).toBe('code')
    expect(kindOf('fyrqo.config.ts')).toBe('config')
    expect(kindOf('src/app.css')).toBe('style')
    expect(kindOf('data.json')).toBe('json')
    expect(kindOf('README.md')).toBe('text')
  })
})
