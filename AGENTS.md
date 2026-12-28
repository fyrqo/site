# AGENTS.md

These rules are for anyone changing www.fyrqo.com, people and AI assistants alike. The checks named here enforce
them; a rule no check enforces yet says so ("not checked yet"), and the check is owed. The code of conduct, security policy and support policy are the
organization's (github.com/fyrqo/.github) and apply here.

## Sources of truth

| What | Where it comes from | Never |
| --- | --- | --- |
| Docs | the core repo's `docs/guide`, copied by `scripts/sync-docs.ts` | edit a copy in this repo |
| Look: colour, type, radius, spacing, motion | Prismora theme parameters in `scripts/build-theme.ts`, written to `src/styles/theme.css` by `bun run theme` (`scripts/theme.test.ts` fails when the file differs) | set a length, colour, radius, shadow or duration by hand (durations: not checked yet) |
| Components and page sections | Prismora elements and patterns (`pm-*` classes, `<pm-*>` elements, their attributes) | restyle them from the site (not checked yet) |
| What the home page lists | runtimes in `src/lib/runtimes.ts`, hosts in `src/lib/hosts.ts`, cards and "Also in the box" in `src/lib/home.ts`, compared with the released docs by `scripts/home.test.ts` and `scripts/hosts.test.ts` | name a runtime, host or guide page anywhere else, or count them by hand |
| Versions, sizes | `node_modules/fyrqo` and `fyrqo/framework-sizes` | type a version or a byte count |

## Design rules (`scripts/design-rules.test.ts`)

- Markup uses Prismora's classes, elements and attributes. If Prismora lacks something generic, add it to Prismora
  (with a test and docs) and use it here. Don't write it in the site.
- `style="…"` may set custom properties that carry data (`--pm-value`, an animation delay). It may not set CSS
  properties.
- The illustration sheets (`ART_SHEETS` in `scripts/design-rules.ts`) and classes (`ART_PREFIXES`) are the site's
  own drawing; the counts below leave them out. Every other stylesheet (home, brand, nav) is page CSS, counted, and
  shrinks toward zero.
- Each finding in `scripts/design-rules.json` (by file and what it is) may only go away: a new one fails even when
  another file got better, and a fixed one is recorded in the same change (`bun scripts/design-rules.ts --write`).
  The measures are in `scripts/design-rules.ts`: inline style properties, own classes, page CSS lines, literal
  colours, literal lengths, `!important`, and Prismora classes no imported sheet styles.

## Code

- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), with no `any`
  (Biome) and no new casts (not checked yet). Biome formats and lints.
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`; not checked yet).
- Verify visual changes in a rendered browser before merging. Compare desktop and phone layouts in
  light and dark modes, check keyboard and touch interactions, and keep before and after screenshots.
  Complete routine visual reviews yourself. Escalate only complex decisions that need the maintainer's
  judgment. Provide a running local preview and plain browser addresses when review is needed.

## Before a push

```sh
bun run lint && bun run typecheck && bun run test && bun run build && bun run e2e
```

CI runs the same commands. `bun run build` ends with `scripts/check-output.ts`, which checks links, preview images
and indexing.
