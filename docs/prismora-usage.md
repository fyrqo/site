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

Client JS (brotli), measured on the built site with every script a page loads (inline loader, router, its islands,
and the element chunks of the tags it has):

| Page | Before | After | Loaded later, when needed |
| --- | --- | --- | --- |
| A docs page (`/docs/signals`) | 15.94 KB | 26.32 KB | the theme controller with the switch (desktop) 3.59 KB; search 5.97 KB on first use |
| Home (`/`) | 17.96 KB | 34.29 KB | the same |
| Showcase | 19.92 KB | 34.94 KB | the same |
| Brand, 404 | 15.53 KB | 25.91 KB | the same |
| Whole site (the build's budget) | 21.82 KB | 50.71 KB | |

What each element costs: Lit with Prismora's base class and foundation sheet, shared by all of them, 7.43 KB;
`pm-command` 5.60, `pm-tabs` 3.89, `pm-segmented` 2.87, `pm-theme-switch` 1.47, `pm-copy-button` 0.85, their shared
stylesheets 2.9, the theme controller 3.51. The floor of 7.43 KB for the first element on a page is most of the
increase, and is reported to Prismora (its ROADMAP, "weight floor").

## Inventory

"Element" is a `pm-*` custom element; "class" is Prismora's plain-HTML form of a component (its CSS, no script).

| Piece | Prismora | Used now | Notes |
| --- | --- | --- | --- |
| Header bar | `.pm-site-header`, `.pm-site-nav`, `.pm-site-actions` | class | Items from `NAV` (`src/lib/site.ts`) |
| Phone menu (drawer) | `.pm-drawer[data-side=bottom][data-sheet]` as a native popover; `pm-drawer` | class | A popover opens without JavaScript, the element does not (it is `display: none` until defined). Prismora 0.9 slides a drawer in only as a `<dialog open>`: an interim rule in `site.css` opens the popover one; fixed in Prismora (`.pm-drawer` opens as a popover) |
| Docs side menu | `.pm-nav` (groups, headings, links); `pm-nav` | class | Sections and pages from the docs frontmatter. Plain links are what a docs sidebar needs; `pm-nav` (12.9 KB) adds collapsing and a rail, not needed here |
| Docs menu on phones | `.pm-drawer` popover, as the phone menu | class | Its button is hand-built (`.docs-fab`): Prismora's `pm-fab` is element-only and does not open a popover |
| Search | `pm-command` | element | Items from `/search.json`. Interim: the island opens pages with Fyrqo's router, as the palette's own `location.assign` reloads the page, and shows no page description, which `CommandItem` cannot carry; both fixed in Prismora |
| Version switcher | `.pm-menu` in a native popover; `pm-menu` | class | Versions from the core repo's tags. `pm-menu` is `display: none` until defined; the popover works without JavaScript |
| Theme switch | `pm-theme-switch` with `ThemeController`, Prismora's `noFlashScript` | element | Mode and surface are Prismora's now (they were the site's own store). The controller loads with the first switch |
| Surface picker (showcase) | `pm-segmented` driving `ThemeController` | element | Choices from Prismora's `SURFACES`. Its events are not typed on `addEventListener` (fixed in Prismora); the island reads the value from the element |
| Code blocks | `.pm-code`, `.pm-code-bar`, `.pm-code-btn`; `pm-code-block` | class | Highlighted at build time by shiki (light and dark). `pm-code-block` highlights text again in the browser with its own highlighter, so it cannot show this; fixed in Prismora (a `<pre>` child is shown as it is), to adopt with that release |
| TS / JS switch in code blocks | `.pm-code-bar` with buttons | hand-built | Site-wide and remembered (the site's `prefs` store, before first paint). Prismora's tabs select per element, not across a page |
| Copy buttons in code blocks | `.pm-code-btn` | class + CodeCopy island | One delegated listener for every block. Moves to `pm-code-block` with the fix above |
| Code tabs (home) | `pm-tabs` | element | Tabs from `TABS` in the page. They were radio buttons with a selector per tab id in CSS. Without JavaScript every snippet shows: an interim rule hides the tab names until defined; fixed in Prismora (undefined tabs are drawn, not run together) |
| Install command copy | `pm-copy-button` | element | Interim rule keeps its box until defined (reported: Prismora reserves it for `pm-button` and `pm-theme-switch`, not for this one) |
| Callouts (`> [!NOTE]`) | `.pm-alert` with `data-tone`, icon, title, body | class | Written by `scripts/build-content.ts`. Static text: the element (8.9 KB) would add nothing |
| Older-docs banner | `.pm-alert[data-tone=warning]` | class | |
| Tables in the docs | `.pm-table` in `.pm-table-wrap` / `.pm-table-scroll` | class | |
| Table of contents | `.pm-toc` | class + TocSpy island | Following the reader is in Prismora's docs template only (its behaviour file); proposed to Prismora as a helper in `utils/` |
| Cards, badges, keyboard keys | `.pm-card`, `.pm-badge`, `.pm-kbd` | class | Static; their elements cost 7.6 to 8.4 KB each for nothing more |
| FAQ (home) | `.pm-accordion` on `<details name>` | class | Works without JavaScript |
| Buttons | `.pm-button` | class | Links and native buttons |
| Previous / next | none (`pm-pagination` is numbered pages) | hand-built (`.pager-link`) | Prismora's docs template uses two buttons; a docs pager is a candidate for Prismora |
| Footer | `.pm-site-footer`, `-cols`, `-bottom` | class | Columns from `FOOTER` (`src/lib/site.ts`) |
| Toasts ("copied") | `toast()` | not used | The copy buttons say "Copied" themselves (as `pm-code-block` does); a toast would say it twice |
| Tooltips | `pm-tooltip` | not used | Native `title` is enough here |
| Dialogs | `pm-dialog` | not used | The only dialog is search's, inside `pm-command` |
| Link preview images (og) | none | hand-built | Drawn at build time by satori, which runs no custom elements and no CSS variables. Its colours are written in `src/og.tsx`; they should come from the theme's resolved tokens (remaining) |
| Fonts, icons, theme | `@prismora/fonts`, `@prismora/icons`, `@prismora/elements/theme` (`defineTheme`, `buildThemeCss`) | yes | `scripts/build-theme.ts` writes `src/styles/theme.css` from the brand seed |

## Remaining

- Code blocks to `pm-code-block` once it shows server-highlighted code (Prismora release after 0.9).
- Remove the interim rules (popover drawer, undefined tabs, copy button box) with that release.
- Search: page descriptions and the router taking the link, from the same release.
- Previous / next and the docs-menu button: Prismora has no plain-HTML form for them.
- The og image's colours from the theme.
- The showcase's todo filters are still the site's own segmented buttons (`.seg`): they are a Fyrqo store demo
  with `aria-pressed` buttons; `pm-segmented` fits them too.
