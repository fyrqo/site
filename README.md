# www.fyrqo.com

The website and docs of [Fyrqo](https://github.com/fyrqo/fyrqo), built with Fyrqo (static
adapter, islands, client navigation) and [Prismora](https://www.npmjs.com/org/prismora).

- **Docs** are written next to the code in the core repo (`docs/guide`) and copied in at build
  time by `scripts/sync-docs.ts`. Edit them there, so a feature and its docs land together.
- **Roadmap.** Only the current `/docs/roadmap` follows the core repo's `main` branch. The site,
  search, Markdown and AI endpoints all use that page. Each build resolves the revision alongside
  the release tags and downloads the page only when that revision changes. Offline builds reuse
  `.cache/docs/roadmap.json` or keep the installed release's roadmap if it is missing. A local
  checkout or an explicit `FYRQO_CORE_REF` supplies every page, including the roadmap.
- **Docs versions.** `/docs` is the Fyrqo release this site is built with (`node_modules/fyrqo`). Each
  older minor has its own docs at `/docs/v<minor>/<page>` (`/docs/v0.6/signals`; its home is
  `/docs/v0.6/introduction`, as a URL ending in `v0.6` would read as a file), from the newest
  `fyrqo@X.Y.Z` tag of that minor. The list comes from the core repo's tags, not by hand
  (`scripts/versions.ts`): every minor below the installed one, down to `OLDEST_DOCS_MINOR` (0.5).
  When the site moves to the next minor, the current one becomes `/docs/v<minor>` by itself. Each tag's docs are downloaded
  once into `.cache/docs/<tag>` (tags don't change); offline, the cache is used, and a missing
  copy fails the build unless `FYRQO_DOCS_OFFLINE=1`, which skips it. Older pages have a version
  banner, `noindex` and a canonical link to the latest page, and stay out of the sitemap,
  `llms.txt`, `llms-full.txt` and `search.json`; their `/docs/…` links point into their version.
  Run the site commands from the repository root. The dev server and static renderer read the
  compiled pages from `src/generated/docs.json` so editing a component skips bundling the archive.
  The docs sidebar has a version menu. `bun run build` ends with `scripts/check-output.ts`, which
  fails on a broken internal link, a missing preview image or an indexable older page.
- **For AI assistants**, `/llms.txt` (index) and `/llms-full.txt` (every page) are endpoints in
  `src/routes`, and each docs page also has a Markdown twin (`/docs/signals.md`), all generated
  from the same docs by `scripts/build-content.ts`.
- **API reference** at `/docs/api` lists the installed release's import paths. Each has a page
  such as `/docs/api/fyrqo/store`, a Markdown twin, and an entry in search and both AI feeds.
  Links to individual signatures on the old page still work. Archived versions keep the original
  single page and headings.
- **Framework sizes** on the home page come from `fyrqo/framework-sizes`, the same measurement
  the core repo's size budget check uses.

```bash
bun install
bun run dev          # http://localhost:3977
bun run build        # dist/static: any static host
bun run e2e          # real-browser tests (CHROME_PATH)
```

**Working on unreleased Fyrqo:** clone the core repo next to this one, `bun install` there, then
`bun run link-core ../fyrqo` here. Docs then come from that checkout as well. Undo with
`git checkout package.json bun.lock && bun install`. CI builds against the Fyrqo release on npm.
For a manual CI run, select `from=core` to build against core's `main`. The optional `core_ref`
accepts a release tag or commit on the first-parent history of `main`. Use the local link above
to try an unmerged branch.

**Working on unreleased Prismora:** run `bun link` in the Prismora checkout's `packages/elements`,
then `bun link @prismora/elements` here. Don't commit the change it makes to `package.json`: the
site depends on Prismora's npm release.

**Playground.** `/playground` compiles and runs small Fyrqo apps in the browser
(`src/playground`, built by `scripts/build-playground.ts`). On www.fyrqo.com an app's preview runs in
a sandboxed frame on `PLAYGROUND_PREVIEW_ORIGIN` (`src/lib/site.ts`), the address Cloudflare Pages
gives this project: it serves the same build, and the preview's code can't reach the site's cookies,
storage or pages. `fyrqo.config.ts` sets the headers that let the two frame each other. Any other
address of the build (a preview deployment, `bun run dev`, `bun run preview`) runs the preview on its
own origin. So does the site for a reader whose browser or network blocks the other one, but only for
the examples and the reader's own code: code from a shared link never runs on the site's origin.

The main site allows same-origin stylesheets and Fyrqo's build-time style hashes. Inline
style attributes carry Shiki colours and component data. CodeMirror uses a constructed sheet
inside each editor, and the preview host loads its stylesheet from its versioned runtime.
The site's permissions policy denies camera, microphone, location, payments and USB.

The preview reads the main options of `navigation` (also available as `app.navigation`) and `app.islands.lifecycle`
from `fyrqo.config.ts`. A top-level `navigation` value takes precedence. The preview picks
the matching compiled island loader. Run `fyrqo build` in a downloaded project for build
options such as `css.split: 'layout'`. Shared runtime modules have one URL across the worker
and the preview frame. Each has its own module instances and its own list of allowed imports.

The compiler, preview workers and editor use `/playground/rt/<build>/`. The directory is
derived from the installed tools, lockfile, example code and playground sources. It changes
with the build inputs so a cached worker keeps the imports from its own build. Deploy the
page, host and runtime together. `bun run dev` regenerates the runtime when an example or
playground source changes. Changes to the docs alone reuse it. A failed playground build
leaves the previous working editor and workers available until a rebuild passes the size checks.

`bun run typecheck` syncs the site’s routes and asset declarations. It checks the preview
server separately with `tsconfig.playground.json` because a visitor can add routes that
do not exist on the documentation site. Both checks inherit the same strict settings.

The build output is `dist/static`; CI uploads it as an artifact. Cloudflare Pages builds each commit
on `main` itself and puts it online; its result is the check "Cloudflare Pages" of the commit. When that
build fails, the last good one stays online: retry it in the Cloudflare dashboard, or merge another commit.
