# Prismora on www.fyrqo.com

Every piece of the site's interface, the Prismora element or class that fits it, and what the site uses today.
The point is real use: where an element does not fit, or costs too much, that is a finding for Prismora (or for
Fyrqo), fixed there, not worked around here for good. Interim rules in the site say so where they are, and name the
fix that removes them.

Prismora is `@prismora/elements` (the version in `package.json`; with `@prismora/fonts` and `@prismora/icons`). The site imports only those
three; `scripts/prismora-imports.test.ts` fails on an import of a name Prismora moved in 0.7 (`@prismora/css`,
`@prismora/theme`, …).

## How elements load

An element's script loads only on a page that has its tag, once one is near the screen: the Elements island
(`src/components/islands/Elements.tsx`) maps each tag to a dynamic import (`src/lib/elements.ts`), so every element
is its own chunk, and it looks again after each client navigation. Until its definition arrives, an element is the
markup the server sent, which Prismora's CSS draws. `pm-command` (search) loads when search is first opened. Fyrqo
has no lazy definition of custom elements yet; the draft RFC 0027 in the core repo proposes it, and this island is
the interim.

Sizes are not typed here, as they go stale: `bun run build` checks the client JS of every page added up against
`budgets.clientJs` in `fyrqo.config.ts`, and each change that moves it says by how much in its commit message. The
first element on a page brings Lit, Prismora's base class and its foundation sheet; that floor is most of what
Prismora costs a page, and is reported to Prismora (its ROADMAP, "weight floor"). A budget per page, what a reader
pays, is a Fyrqo option still to propose.

## Inventory

"Element" is a `pm-*` custom element; "class" is Prismora's plain-HTML form of a component (its CSS, no script).

| Piece | Prismora | Used | Notes |
| --- | --- | --- | --- |
| Header bar | `.pm-site-header`, `.pm-site-nav[data-current=accent]`, `.pm-site-actions`, `.pm-brand` | class | Items from `NAV` (`src/lib/site.ts`). Search, theme switch, GitHub and menu buttons share Prismora's one control height (e2e checks it) |
| Search button | `.pm-search-trigger` with `.pm-kbd` | class | |
| Search | `pm-command` with rich items (`description`, `icon`, `iconEnd`, `group-display="inline"`) | element | Items from `/search.json`; the island opens pages with Fyrqo's router (`pm-select` is cancelable). Icons registered with `registerIcons` |
| Phone menu | `.pm-drawer` popover with a `.pm-nav` of `.pm-nav-link` rows, `.pm-separator`, `pm-theme-switch show-labels` | class | Rows are 3rem tall in a sheet (Prismora) |
| Docs layout | `.pm-docs` with `.pm-docs-nav`, `.pm-docs-main`, `.pm-docs-toc`, `.pm-fab.pm-docs-open` | class | Columns by width, sticky asides under the header; works through Fyrqo's `display: contents` outlet |
| Docs side menu | `.pm-nav` (groups, headings, links) with `pm-nav-filter` (the `/` filter) | class + element | Sections and pages from the docs frontmatter |
| Docs menu on phones | `.pm-drawer` popover opened by `.pm-button.pm-fab.pm-docs-open` | class | |
| Version switcher | `pm-combobox` | element | Versions from the core repo's tags |
| Theme switch | `pm-theme-switch` with `ThemeController`, Prismora's `noFlashScript` | element | |
| Code blocks | `pm-code-block` with server-highlighted `<pre>` (Shiki's CSS-variables theme, which Prismora maps to the theme's token colours in both modes) | element | Written by `scripts/build-content.ts`; Prismora draws it before definition |
| TSX / JSX switch | `pm-code-block` variants: two `<pre data-variant>`, `sync="code-lang"`, `codeVariantScript` before first paint | element | Site-wide and remembered under `pm-code-variants`; the site's old `fyrqo:prefs` choice is carried over once |
| Code tabs (home) | `pm-tabs align="center"` | element | |
| Install command | `.pm-shell-command` with `pm-copy-button` | class + element | |
| Hero | `.pm-hero[data-layout=split]`, `.pm-hero-copy`, `.pm-announce`, `.pm-gradient-text[data-motion=sweep]`, `.pm-facts` | class | The spark field and the hero illustration stay the site's art |
| Runtimes row | `.pm-logos` of `.pm-logo` | class | A still row: the marquee's script cost more than the budget allowed |
| Hosts picker (home) | `.pm-choice-grid` of `.pm-check-label` radio cards | class | |
| Steps, features, runtime and deploy cards | `.pm-grid[data-fit]` of `.pm-card.pm-feature` | class | The feature illustrations (`features.css`, `art.css`) stay the site's art |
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

## Remaining

- Fyrqo: a client JS budget per page (an RFC), so the build checks what a reader pays rather than every page added up.
- Fyrqo: lazy definition of custom elements (draft RFC 0027); the Elements island is the interim.
- Bun's CSS bundler (1.4) cannot parse `@container scroll-state()`; Prismora keeps `.pm-sticky` in its own sheet
  so the site can bundle `helpers.css`.
- The og image's colours from the theme.
