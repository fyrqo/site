# AGENTS.md

These rules are for anyone changing www.fyrqo.com, people and AI assistants alike. The checks named here enforce
them; a rule without a check is a bug in this file. The code of conduct, security policy and support policy are the
organization's (github.com/fyrqo/.github) and apply here.

## Sources of truth

| What | Where it comes from | Never |
| --- | --- | --- |
| Docs | the core repo's `docs/guide`, copied by `scripts/sync-docs.ts` | edit a copy in this repo |
| Look: colour, type, radius, spacing, motion | Prismora theme parameters (`fyrqo.config.ts` → `scripts/build-theme.ts` → `src/styles/theme.css`) | set a length, colour, radius, shadow or duration by hand |
| Components and page sections | Prismora elements and patterns (`pm-*` classes, `<pm-*>` elements, their attributes) | restyle them from the site |
| Versions, sizes | `node_modules/fyrqo` and `fyrqo/framework-sizes` | type a version or a byte count |

## Design rules (`scripts/design-rules.test.ts`)

- Markup uses Prismora's classes, elements and attributes. If Prismora lacks something generic, add it to Prismora
  (with a test and docs) and use it here. Don't write it in the site.
- `style="…"` may set custom properties that carry data (`--pm-value`, an animation delay). It may not set CSS
  properties.
- The site's own CSS is the illustrations (`src/styles/art.css`, `features.css`; class prefixes in
  `ART_PREFIXES`). Other stylesheets shrink toward zero.
- Each count in `scripts/design-rules.json` (inline style properties, own classes, page CSS lines, literal colours,
  literal lengths, `!important`) may only fall. When one falls, lower it in the same change.

## Code

- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), with no `any` and no
  new casts. Biome formats and lints.
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- A UI change comes with screenshots: desktop and phone, light and dark, before and after. Someone other than the
  author reviews them before merge. Passing tests is not enough for a visual change.

## Before a push

```sh
bun run lint && bun run typecheck && bun run test && bun run build && bun run e2e
```

CI runs the same commands. `bun run build` ends with `scripts/check-output.ts`, which checks links, preview images
and indexing.
