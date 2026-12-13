# Prismora on www.fyrqo.com

Every piece of the site's interface, the Prismora element or class that fits it, and what the site uses today.
The point is real use: where an element does not fit, or costs too much, that is a finding for Prismora (or for
Fyrqo), fixed there, not worked around here for good. Interim rules in the site say so where they are, and name the
fix that removes them.

Prismora is `@prismora/elements` 0.9 (with `@prismora/fonts` and `@prismora/icons`). The site imports only those
three; `scripts/prismora-imports.test.ts` fails on an import of a name Prismora moved in 0.7 (`@prismora/css`,
`@prismora/theme`, …).

## How elements load

An element's script loads only on a page that has its tag, once one is near the screen: the Elements island
(`src/components/islands/Elements.tsx`) maps each tag to a dynamic import (`src/lib/elements.ts`), so every element
is its own chunk, and it looks again after each client navigation. Until its definition arrives, an element is the
markup the server sent, which Prismora's CSS draws. `pm-command` (search) loads when search is first opened. Fyrqo
has no lazy definition of custom elements yet; the draft RFC 0027 in the core repo proposes it, and this island is
the interim.

Client JS (brotli), measured on the built site with every script a page loads (inline scripts, router, its islands,
and the element chunks of the tags it has). "Before" is the site before Prismora; the middle column is the first
Prismora version; "now" is with every piece of the site from Prismora:

| Page | Before | First Prismora | Now |
| --- | --- | --- | --- |
| A docs page (`/docs/signals`) | 16.31 KB | 30.64 KB | 34.12 KB |
| Home (`/`) | 18.33 KB | 38.55 KB | 43.85 KB |
| Showcase | 20.44 KB | 39.28 KB | 39.76 KB |
| Brand, 404 | 15.91 KB | 30.24 KB | 28.44 KB |
| Whole site (the build's budget, every page's scripts added up) | 21.84 KB | 50.71 KB | 58.76 KB |

What each element costs: Lit with Prismora's base class and foundation sheet, shared by all of them, 7.49 KB;
`pm-command` 6.91 (with `pm-icon` 0.88 and the result icons 0.84, on first search), `pm-code-block` 4.65, `pm-tabs`
4.09, `pm-segmented` 2.88, `pm-theme-switch` 1.47, `pm-copy-button` 0.85, the theme controller 3.51. The floor of
7.49 KB for the first element on a page is most of the increase, and is reported to Prismora (its ROADMAP, "weight
floor"). Fyrqo's `budgets.clientJs` adds up every page's scripts (60 KB here); a budget per page, what a reader pays,
is a Fyrqo option still to propose.

## Inventory

"Element" is a `pm-*` custom element; "class" is Prismora's plain-HTML form of a component (its CSS, no script).

| Piece | Prismora | Used | Notes |
| --- | --- | --- | --- |
| Header bar | `.pm-site-header`, `.pm-site-nav[data-current=accent]`, `.pm-site-actions`, `.pm-brand` | class | Items from `NAV` (`src/lib/site.ts`). Search, theme switch, GitHub and menu buttons share Prismora's one control height (e2e checks it) |
| Search button | `.pm-search-trigger` with `.pm-kbd` | class | |
| Search | `pm-command` with rich items (`description`, `icon`, `iconEnd`, `group-display="inline"`) | element | Items from `/search.json`; the island opens pages with Fyrqo's router (`pm-select` is cancelable). Icons registered with `registerIcons` |
| Phone menu | `.pm-drawer` popover with a `.pm-nav` of `.pm-nav-link` rows, `.pm-separator`, `pm-theme-switch show-labels` | class | Rows are 3rem tall in a sheet (Prismora) |
| Docs layout | `.pm-docs` with `.pm-docs-nav`, `.pm-docs-main`, `.pm-docs-toc`, `.pm-fab.pm-docs-open` | class | Columns by width, sticky asides under the header; works through Fyrqo's `display: contents` outlet |
| Docs side menu | `.pm-nav` (groups, headings, links) | class | Sections and pages from the docs frontmatter |
| Docs menu on phones | `.pm-drawer` popover opened by `.pm-button.pm-fab.pm-docs-open` | class | |
| Version switcher | `.pm-input.pm-picker-trigger` opening a `.pm-menu` popover; current version marked by `aria-current` | class | Versions from the core repo's tags |
| Theme switch | `pm-theme-switch` with `ThemeController`, Prismora's `noFlashScript` | element | |
| Surface picker (showcase) | `pm-segmented` driving `ThemeController` | element | Choices from Prismora's `SURFACES` |
| Code blocks | `pm-code-block` with server-highlighted `<pre>` (Shiki, light and dark through `--shiki-light/dark`) | element | Written by `scripts/build-content.ts`; Prismora draws it before definition |
| TSX / JSX switch | `pm-code-block` variants: two `<pre data-variant>`, `sync="code-lang"`, `codeVariantScript` before first paint | element | Site-wide and remembered under `pm-code-variants`; the site's old `fyrqo:prefs` choice is carried over once |
| Code tabs (home) | `pm-tabs align="center"` | element | |
| Install command | `.pm-shell-command` with `pm-copy-button` | class + element | |
| Hero | `.pm-hero[data-layout=split]`, `.pm-hero-copy`, `.pm-announce`, `.pm-gradient-text[data-motion=sweep]`, `.pm-facts` | class | The spark field and the hero illustration stay the site's art |
| Runtimes row | `.pm-marquee` with `.pm-logo` | class | |
| Steps, features, runtime and deploy cards | `.pm-grid[data-fit]` of `.pm-card.pm-feature` | class | The feature illustrations (`features.css`) stay the site's art; the hero art and the islands diagram are gone (the home redesign) |
| Size numbers | `.pm-meter[data-fill=gradient][data-reveal]`, `.pm-score` rings | class | |
| FAQ | `.pm-accordion` on `<details name>` | class | Works without JavaScript |
| Call to action | `.pm-cta` | class | |
| Callouts (`> [!NOTE]`) | `.pm-alert` with `data-tone`, icon, title, body | class | Written by `scripts/build-content.ts` |
| Older-docs banner | `.pm-alert[data-tone=warning]` | class | |
| Docs prose, headings | `.pm-prose[data-divided]`, `.pm-anchor` heading links | class | |
| Tables in the docs | `.pm-table` in `.pm-table-wrap` / `.pm-table-scroll` | class | |
| Table of contents | `.pm-toc` with `data-level`, `followHeadings()` (TocSpy island) | class + helper | |
| Previous / next | `.pm-pager` of `.pm-card[data-interactive]` with `rel` | class | |
| Showcase demos | `.pm-card`, `.pm-split`, `.pm-art`, `.pm-list`, `.pm-input`, `.pm-checkbox`, `.pm-segmented` (plain), `.pm-status`, `.pm-skeleton`, `.pm-dl`, `.pm-meter`, `.pm-button-group` | class | The todo filter is Prismora's plain segmented control (radios); the store demos are Fyrqo's |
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
