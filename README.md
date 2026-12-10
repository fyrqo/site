# www.fyrqo.com

The website and docs of [Fyrqo](https://github.com/fyrqo/fyrqo), built with Fyrqo (static
adapter, islands, client navigation) and [Prismora](https://www.npmjs.com/org/prismora).

- **Docs** are written next to the code in the core repo (`docs/guide`) and copied in at build
  time by `scripts/sync-docs.ts`. Edit them there, so a feature and its docs land together.
- **For AI assistants**, `/llms.txt` (index) and `/llms-full.txt` (every page) are endpoints in
  `src/routes`, and each docs page also has a Markdown twin (`/docs/signals.md`), all generated
  from the same docs by `scripts/build-content.ts`.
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
`git checkout package.json && bun install`. Until the first npm release, CI builds this way
against the core repo's `main` (see `.github/workflows/ci.yml`).

The build output is `dist/static`; CI uploads it as an artifact. Deployment is set up separately
for the chosen host.
