# Prismora on www.fyrqo.com

Every piece of the site's interface, the Prismora element or class that fits it, and what the site uses today.
The point is real use: where an element does not fit, or costs too much, that is a finding for Prismora (or for
Fyrqo), fixed there, not worked around here for good. Interim rules in the site say so where they are, and name the
fix that removes them.

Prismora is `@prismora/elements` (the version in `package.json`; with `@prismora/fonts` and `@prismora/icons`). The site imports only those
three; `scripts/prismora-imports.test.ts` fails on an import of a name Prismora moved in 0.7 (`@prismora/css`,
`@prismora/theme`, …).

## How elements load

Fyrqo registers each element when it approaches the viewport. The `elements` setting reads
the module paths from `src/lib/elements.ts`. The theme module shares one controller across switches and navigations. The playground
loads a single module for its resizable panes, panel selector, file tree and file actions.
This registers the hidden file menu before the first keyboard or pointer action.
Search loads `pm-command` and its icons on first open. On client navigation Fyrqo stops observing
the previous page. Prismora’s CSS styles server-rendered markup until registration.

`src/routes/+layout.tsx` imports the font sheets, `@prismora/elements/css/foundation-core.css`,
`src/styles/theme.css` and `src/site.css` in that order. The foundation supplies the reset,
layout and utilities. The last sheet imports selected components and the site’s own styles.
The build checks local CSS imports after bundling.

`prismora.json` tells the CLI where to read the configuration and write the generated CSS.
`bun run theme` and `prismora theme build` generate the same complete theme, including
surfaces and presets. Use `bunx @prismora/cli doctor --imports` to check setup, contrast
and registration. The audit flags dynamic imports and paths outside the project as uncertain.
Check those controls in the browser before changing which modules load on a page.

`bun run build` checks all emitted client scripts against `budgets.clientJs`. The editor,
compiler and preview bundles have their own check in `scripts/build-playground.ts`. Run
`bunx fyrqo build --report files` to inspect each route’s initial and deferred dependencies
in `.fyrqo/loading.json`. The [CLI guide](https://www.fyrqo.com/docs/cli#checking-individual-pages-in-ci)
shows how to check individual pages in CI. Verify first loads in a cold browser session.

## Inventory

"Element" is a `pm-*` custom element; "class" is Prismora's plain-HTML form of a component (its CSS, no script).

| Piece | Prismora | Used | Notes |
| --- | --- | --- | --- |
| Header bar | `.pm-site-header`, `.pm-site-nav[data-current=accent]`, `.pm-site-actions`, `.pm-brand` | class | Items from `NAV` (`src/lib/site.ts`). Search, theme switch, GitHub and menu buttons share Prismora's one control height (e2e checks it) |
| Search button | `.pm-search-trigger` with `.pm-kbd` | class | |
| Search | `pm-command` with rich items (`description`, `icon`, `iconEnd`, `group-display="inline"`) | element | Items from `/search.json`; the island opens pages with Fyrqo's router (`pm-select` is cancelable). Icons registered with `registerIcons` |
| Phone menu | `.pm-drawer` popover with a `.pm-nav` of `.pm-nav-link` rows, `.pm-separator`, `pm-theme-switch show-labels` | class | Rows are 3rem tall in a sheet (Prismora) |
| Docs layout | `.pm-docs` with `.pm-docs-nav`, `.pm-docs-main`, `.pm-docs-toc`, `.pm-docs-open` | class | Columns by width, sticky asides under the header; works through Fyrqo's `display: contents` outlet |
| Docs side menu | `.pm-nav` (groups, headings, links) with `pm-nav-filter` (the `/` filter) | class + element | Sections and pages from the docs frontmatter |
| Docs menu on phones | `.pm-drawer` popover opened by `.pm-button.pm-docs-open` | class | Sits in the page above the article to keep all lines readable |
| Version switcher | `pm-combobox` | element | Versions from the core repo's tags |
| Theme switch | `pm-theme-switch` with `ThemeController`, Prismora's `noFlashScript` | element | |
| Code blocks | `pm-code-block` with server-highlighted `<pre>` (Shiki's CSS-variables theme, which Prismora maps to the theme's token colours in both modes) | element | Written by `scripts/build-content.ts`; Prismora draws it before definition |
| TSX / JSX switch | `pm-code-block` variants: two `<pre data-variant>`, `sync="code-lang"`, `codeVariantScript` before first paint | element | Site-wide and remembered under `pm-code-variants`; the site's old `fyrqo:prefs` choice is carried over once |
| Code tabs (home) | `pm-tabs align="center"` | element | |
| Install command | `pm-code-block` with `compact` and a shell prompt | element | |
| Hero | `.pm-hero[data-layout=split]`, `.pm-hero-copy`, `.pm-announce`, `.pm-gradient-text[data-motion=sweep]`, `.pm-facts` | class | The spark field and the hero illustration stay the site's art |
| Runs on (home) | `.pm-marquee` of `.pm-logo` | class | The CSS form, with no script. Names from `RUNS_ON` (`src/lib/home.ts`) |
| Hosts picker (home) | `.pm-choice-grid` of `.pm-check-label` radio cards | class | |
| Steps, features, runtime and deploy cards | `.pm-grid[data-fit]` of `.pm-card.pm-feature` | class | The feature illustrations (`features.css`, `art.css`) stay the site's art |
| Also in the box (home) | `.pm-cluster` of `.pm-button[data-size=sm]` | class | Guide pages with no card, by their own titles |
| Size numbers | `.pm-meter[data-fill=gradient][data-reveal]`, `.pm-score` rings | class | |
| FAQ | `.pm-accordion` on `<details name>` | class | Works without JavaScript |
| Call to action | `.pm-cta` | class | |
| Callouts (`> [!NOTE]`) | `.pm-alert` with `data-tone`, icon, title, body | class | Written by `scripts/build-content.ts` |
| Older-docs banner | `.pm-alert[data-tone=warning]` | class | |
| Docs prose, headings | `.pm-prose[data-divided]`, `.pm-anchor` heading links | class | |
| Tables in the docs | `.pm-table` in `.pm-table-wrap` / `.pm-table-scroll` | class | |
| Table of contents | `pm-toc` | element | |
| Previous / next | `.pm-pager` of `.pm-card[data-interactive]` with `rel` | class | |
| Playground | `.pm-pane`, `pm-splitter`, `pm-tree`, `pm-menu`, `pm-context-menu`, `pm-segmented` tabs on phones, `.pm-table`, `.pm-alert`, `.pm-badge`; Prismora's `confirm()` and `toast()` | class + element | The editor is CodeMirror, in the theme's colours |
| Brand page | `.pm-hero`, `.pm-grid`, `.pm-card` tiles and swatches, `.pm-alert` (do / don't) | class | The logo files sit on their own fixed backgrounds |
| 404 and error pages | `.pm-hero[data-fill]`, `.pm-display`, `pm-code-block` for the stack | class | |
| Navigation progress | `.pm-page-progress` fed by `--fyrqo-nav-progress` and `data-nav` | class | The bolt badge for slow loads is the site's |
| Docs loading | `.pm-skeleton` in the shape of an article | class | |
| Skip link | `.pm-skip-link` | class | |
| Footer | `.pm-site-footer`, `-cols`, `-bottom`, `.pm-brand` | class | Columns from `FOOTER` (`src/lib/site.ts`) |
| Link preview images (og) | none | hand-built | Drawn at build time by satori, which runs no custom elements and no CSS variables (remaining: colours from the theme) |
| Fonts, icons, theme | `@prismora/fonts`, `@prismora/icons`, `@prismora/elements/theme` | yes | `scripts/build-theme.ts` writes `src/styles/theme.css` from the brand seed |

## Current limits and proposals

- `budgets.clientJs` covers the complete script graph. A built-in per-page option remains a proposal.
  Individual limits can use the detailed report as described above.
- Fyrqo handles lazy registration with the `elements` configuration (RFC 0027).
- Prismora keeps sticky controls with scroll-state queries in a separate sheet. This site uses
  Fyrqo’s native CSS bundler.
- Link previews use `src/lib/brand.ts`, which also supplies the seed colours for `scripts/build-theme.ts`.
  Using the generated palette in previews would change the artwork and remains a separate proposal.
