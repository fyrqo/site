import {
  arrowDown,
  arrowLeft,
  ban,
  chevronDown,
  code,
  copy,
  download,
  externalLink,
  filePlus,
  folderDown,
  folderPlus,
  info,
  pencil,
  rotateCcw,
  rotateCw,
  share2,
  squareTerminal,
  trash2,
  x,
} from '@prismora/icons'
import { For } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { Playground } from '../../components/islands/Playground.tsx'
import { Search } from '../../components/islands/Search.tsx'
import { Logo } from '../../components/Logo.tsx'
import { RouteMenu } from '../../components/RouteMenu.tsx'
import { examples } from '../../generated/playground.ts'
import { FYRQO_VERSION } from '../../generated/version.ts'

export const head = {
  title: 'Playground · Fyrqo',
  description:
    'Fyrqo apps you edit and run in your browser: the real compiler and server, a live preview, the compiled output and the islands.',
}

/** The groups of the example list, in the order of examples.json. */
const GROUPS = [...new Set(examples.map((e) => e.group))].map((group) => ({
  group,
  items: examples.filter((e) => e.group === group),
}))
const first = examples[0]

/**
 * The open example's files, under its entry in the list: the playground fills the tree and moves it under the
 * example that is open. One menu serves every item; its entries change with what it opens on.
 */
function FileTree() {
  return (
    <pm-context-menu menu="pg-file-menu" id="pg-tree-region" hidden>
      <pm-tree label="Files of the example" id="pg-tree" style="--pm-tree-indent: 0.875rem" />
    </pm-context-menu>
  )
}

/** The menu of the file tree, and the question a delete asks. */
function FileMenu() {
  return (
    <>
      <pm-menu id="pg-file-menu">
        <button type="button" role="menuitem" data-action="new-file">
          <Icon data={filePlus} />
          New file
        </button>
        <button type="button" role="menuitem" data-action="new-folder">
          <Icon data={folderPlus} />
          New folder
        </button>
        <button type="button" role="menuitem" data-action="rename">
          <Icon data={pencil} />
          Rename
          <kbd class="pm-kbd">F2</kbd>
        </button>
        <button type="button" role="menuitem" data-action="duplicate">
          <Icon data={copy} />
          Duplicate
        </button>
        <button type="button" role="menuitem" data-action="delete">
          <Icon data={trash2} />
          Delete
          <kbd class="pm-kbd">Del</kbd>
        </button>
      </pm-menu>
      <dialog class="pm-dialog" data-size="sm" id="pg-confirm" aria-labelledby="pg-confirm-title">
        <h2 class="pm-dialog-title" id="pg-confirm-title" data-confirm="title">
          Delete?
        </h2>
        <p class="pm-muted" data-confirm="text" />
        <form method="dialog">
          <button type="submit" class="pm-button" data-variant="ghost" value="cancel" autofocus>
            Cancel
          </button>
          <button
            type="submit"
            class="pm-button"
            data-variant="solid"
            data-tone="danger"
            value="delete"
          >
            Delete
          </button>
        </form>
      </dialog>
    </>
  )
}

/** The views of the output side. */
const VIEWS = [
  { value: 'preview', label: 'Preview' },
  { value: 'compiled', label: 'Compiled' },
  { value: 'islands', label: 'Islands' },
]
/** On a phone the regions are views of one column, chosen by these tabs. */
const TABS = [
  { value: 'files', label: 'Files' },
  { value: 'code', label: 'Code' },
  { value: 'preview', label: 'Preview' },
  { value: 'terminal', label: 'Terminal' },
]
/** What the terminal can show: everything, problems only, or one source. */
const SOURCES = [
  { value: 'all', label: 'Everything' },
  { value: 'problems', label: 'Errors and warnings' },
  { value: 'compiler', label: 'Compiler' },
  { value: 'request', label: 'Requests' },
  { value: 'server', label: 'Server console' },
  { value: 'browser', label: 'Browser console' },
]

/** A small button with an icon and a text, as the toolbars have them. */
function ToolButton(props: {
  id: string
  icon: Parameters<typeof Icon>[0]['data']
  label: string
}) {
  return (
    <button
      type="button"
      class="pm-button"
      data-variant="ghost"
      data-size="sm"
      id={props.id}
      disabled
    >
      <Icon data={props.icon} />
      {props.label}
    </button>
  )
}

/**
 * The side's head: the way back to where the reader came from, a "go to" over the site's pages, search and the
 * colour mode (the site's header is not on this page), and what the playground is, in a popover.
 */
function SideHead() {
  return (
    <header class="pm-stack pm-gap-2">
      <div class="pm-cluster pm-gap-1">
        <a class="pm-brand pm-grow" href="/" aria-label="Fyrqo home">
          <Logo id="logo-playground" />
          <span class="pm-stack pm-gap-0">
            <h1 class="pm-text-md pm-font-display">Playground</h1>
            <span class="pm-text-xs pm-muted">Fyrqo {FYRQO_VERSION}</span>
          </span>
        </a>
        <button
          type="button"
          class="pm-button"
          data-variant="ghost"
          data-size="sm"
          data-icon
          popovertarget="pg-info"
          aria-label="About the playground"
        >
          <Icon data={info} />
        </button>
        {/* A drawer as a native popover: it opens without JavaScript, with a backdrop, light dismiss and Escape. */}
        <div
          id="pg-info"
          class="pm-drawer"
          data-side="start"
          popover="auto"
          role="dialog"
          aria-labelledby="pg-info-title"
        >
          <header>
            <h2 id="pg-info-title" class="pm-dialog-title">
              About the playground
            </h2>
          </header>
          <button
            type="button"
            class="pm-button pm-dialog-close"
            data-variant="ghost"
            data-icon
            popovertarget="pg-info"
            popovertargetaction="hide"
            aria-label="Close"
          >
            <Icon data={x} />
          </button>
          <div class="pm-stack pm-gap-2 pm-text-sm">
            <p>
              Small Fyrqo apps, compiled by Fyrqo's compiler and served by its request handler, both
              running in your browser. Edit a file and the preview follows; nothing is sent to a
              server.
            </p>
            <p class="pm-muted">
              Everything an example does runs here for real: pages, loaders, actions, endpoints,
              middleware, streaming and islands. Not in the playground:{' '}
              <a href="/docs/i18n">translation</a> (its catalogs are written to disk by the CLI),
              the <a href="/docs/rust-backend">Rust runtime</a> and{' '}
              <a href="/docs/realtime">realtime channels</a> (WebSocket servers). The examples in
              the core repository's <code>examples/</code> folder have them.
            </p>
            <p class="pm-muted">
              What a browser does differently from a server: the app's requests to other sites
              follow the browser's cross-origin rules (CORS); its cookies are kept as the page's
              own, so HttpOnly does not hide them from its pages; and a preview opened in a new tab
              works while this tab stays open, which serves it.
            </p>
          </div>
        </div>
      </div>
      <div class="pm-cluster pm-gap-1">
        <a
          class="pm-button"
          data-variant="outline"
          data-size="sm"
          data-icon
          href="/"
          id="pg-exit"
          aria-label="Back"
          title="Back"
        >
          <Icon data={arrowLeft} />
        </a>
        <div class="pm-grow">
          <RouteMenu current="/playground" />
        </div>
      </div>
      <div class="pm-cluster pm-gap-1">
        <Search client:idle fill />
        <pm-theme-switch size="sm" variant="toggle" />
      </div>
    </header>
  )
}

/**
 * The terminal: what the compiler, the preview's server and its pages say, in one list in the order it happened,
 * with a filter, a clear button and a prompt for a few commands.
 */
function Terminal() {
  return (
    <section
      slot="end"
      class="pm-pane pm-surface"
      data-fill
      data-inset
      id="pg-terminal"
      aria-labelledby="pg-term-title"
      style="--pm-gap: var(--pm-space-1)"
    >
      <div class="pm-cluster pm-gap-1">
        <strong class="pm-text-sm" id="pg-term-title">
          Terminal
        </strong>
        {/* In a box of its own, the select is as wide as its longest choice; the filter takes the rest. */}
        <div>
          <select class="pm-select" data-size="sm" id="pg-term-source" aria-label="Show">
            <For each={SOURCES}>{(o) => <option value={o.value}>{o.label}</option>}</For>
          </select>
        </div>
        <input
          class="pm-input pm-grow"
          data-size="sm"
          type="search"
          id="pg-term-filter"
          placeholder="Filter"
          aria-label="Filter the terminal"
        />
        <button
          type="button"
          class="pm-button"
          data-variant="ghost"
          data-size="sm"
          data-icon
          id="pg-term-clear"
          aria-label="Clear the terminal"
          title="Clear"
        >
          <Icon data={ban} />
        </button>
        <button
          type="button"
          class="pm-button"
          data-variant="ghost"
          data-size="sm"
          data-icon
          id="pg-term-close"
          aria-label="Close the terminal"
          title="Close"
        >
          <Icon data={chevronDown} />
        </button>
      </div>
      <section
        class="pm-pane-body pm-scroll-area"
        id="pg-term-scroll"
        tabindex="0"
        aria-label="Terminal output"
        style="--pm-scroll-height: 100%"
      >
        <ol
          // biome-ignore lint/a11y/noRedundantRoles: [role="list"] is Prismora's list reset (no markers, no indent).
          role="list"
          class="pm-stack pm-gap-0 pm-text-xs pm-font-mono"
          id="pg-term"
          aria-live="polite"
        />
      </section>
      <div class="pm-cluster pm-gap-1">
        <button
          type="button"
          class="pm-button"
          data-variant="soft"
          data-size="sm"
          id="pg-term-follow"
          hidden
        >
          <Icon data={arrowDown} />
          New output
        </button>
        <form class="pm-cluster pm-gap-1 pm-grow" id="pg-term-prompt">
          <span class="pm-muted pm-font-mono" aria-hidden="true">
            ›
          </span>
          <input
            class="pm-input pm-grow pm-font-mono"
            data-size="sm"
            id="pg-term-input"
            name="command"
            autocomplete="off"
            spellcheck={false}
            placeholder="help, routes, curl /path, open /path, clear"
            aria-label="Command"
          />
        </form>
      </div>
    </section>
  )
}

/**
 * The playground, a full-screen app: the examples with their files at the side, the editor and the output side by
 * side, the terminal under both; each region scrolls on its own and the page never does. What the page renders is the
 * frame and the empty regions; the Playground island loads the editor, the compiler and the server that fill them
 * (public/playground/rt, built by scripts/build-playground.ts). Without JavaScript the list still links to each
 * example's docs.
 */
export default function PlaygroundPage() {
  return (
    <section
      class="pm-pane"
      data-screen
      data-inset
      id="pg"
      data-test="playground"
      style="--pm-gap: var(--pm-space-2)"
    >
      <pm-segmented label="Show" value="preview" size="sm" id="pg-tabs" full hidden>
        <For each={TABS}>{(t) => <pm-segment value={t.value}>{t.label}</pm-segment>}</For>
      </pm-segmented>
      <pm-splitter
        class="pm-pane-body"
        id="pg-side-split"
        position="20"
        min="14"
        max="40"
        label="Examples"
        flush
      >
        <aside
          slot="start"
          class="pm-pane pm-surface"
          data-fill
          data-inset
          id="pg-side"
          style="--pm-gap: var(--pm-space-2)"
        >
          <SideHead />
          <nav
            class="pm-nav pm-pane-body pm-scroll-area"
            aria-label="Examples"
            tabindex="0"
            style="--pm-scroll-height: 100%"
          >
            <For each={GROUPS}>
              {(g, i) => (
                <div class="pm-nav-group" data-labelled>
                  <p class="pm-nav-heading" id={`pg-group-${i}`}>
                    {g.group}
                  </p>
                  {/* biome-ignore lint/a11y/noRedundantRoles: Prismora's plain-HTML nav draws a labelled group's guide line on
                    [role="list"]; the role also keeps the list a list where list-style is none (Safari). */}
                  <ul role="list" class="pm-nav-list" aria-labelledby={`pg-group-${i}`}>
                    <For each={g.items}>
                      {(e) => (
                        <li class="pm-nav-item">
                          <a
                            class="pm-nav-link"
                            href={`/playground?example=${e.id}`}
                            data-example={e.id}
                            aria-current={e.id === first?.id ? 'page' : undefined}
                          >
                            <span class="pm-nav-label">{e.title}</span>
                          </a>
                          {e.id === first?.id ? <FileTree /> : null}
                        </li>
                      )}
                    </For>
                  </ul>
                </div>
              )}
            </For>
          </nav>
        </aside>
        <div slot="end" class="pm-pane" data-fill id="pg-work" style="--pm-gap: var(--pm-space-2)">
          <div class="pm-cluster">
            <div class="pm-stack pm-gap-0">
              <strong id="pg-title">{first?.title}</strong>
              <span class="pm-text-sm pm-muted" id="pg-description">
                {first?.description}{' '}
                <a id="pg-doc" href={first?.doc}>
                  Docs
                </a>
              </span>
            </div>
            <span class="pm-spacer" />
            <div class="pm-cluster pm-gap-1">
              <ToolButton id="pg-share" icon={share2} label="Share" />
              <ToolButton id="pg-reset" icon={rotateCcw} label="Reset" />
              <ToolButton id="pg-zip" icon={download} label="Zip" />
              <button
                type="button"
                class="pm-button"
                data-variant="ghost"
                data-size="sm"
                id="pg-folder"
                hidden
              >
                <Icon data={folderDown} />
                Folder
              </button>
            </div>
          </div>
          <pm-splitter
            class="pm-pane-body"
            id="pg-term-split"
            orientation="vertical"
            position="72"
            min="20"
            max="90"
            label="Editor and preview"
            flush
          >
            <div slot="start" class="pm-pane" data-fill>
              <pm-splitter
                class="pm-pane-body"
                id="pg-split"
                position="50"
                min="20"
                max="80"
                label="Code"
                flush
              >
                <div
                  slot="start"
                  class="pm-pane"
                  data-fill
                  data-inset
                  id="pg-code"
                  style="--pm-gap: var(--pm-space-1)"
                >
                  <nav class="pm-cluster pm-gap-1 pm-text-sm" aria-label="Open file">
                    <ol
                      class="pm-breadcrumb pm-font-mono"
                      id="pg-crumbs"
                      style="--pm-breadcrumb-separator: '›'"
                    >
                      <li>
                        <span class="pm-breadcrumb-link" aria-current="page">
                          {first?.open.replace(/^src\//, '')}
                        </span>
                      </li>
                    </ol>
                    <pm-copy-button id="pg-copy-path" value={first?.open} label="Copy path" />
                  </nav>
                  <div class="pm-pane-body" id="pg-editor" data-state="loading">
                    <p class="pm-muted pm-text-sm" data-show="loading">
                      Loading the editor and the compiler…
                    </p>
                  </div>
                </div>
                <div
                  slot="end"
                  class="pm-pane"
                  data-fill
                  data-inset
                  id="pg-out"
                  style="--pm-gap: var(--pm-space-2)"
                >
                  <pm-segmented label="Output" value="preview" size="sm" id="pg-views">
                    <For each={VIEWS}>
                      {(v) => <pm-segment value={v.value}>{v.label}</pm-segment>}
                    </For>
                  </pm-segmented>
                  <Output />
                </div>
              </pm-splitter>
            </div>
            <Terminal />
          </pm-splitter>
          <div class="pm-cluster pm-gap-2 pm-text-xs" id="pg-status">
            <button
              type="button"
              class="pm-button"
              data-variant="ghost"
              data-size="sm"
              id="pg-term-toggle"
              aria-controls="pg-terminal"
              aria-expanded="true"
            >
              <Icon data={squareTerminal} />
              Terminal
              <span class="pm-badge" data-tone="danger" id="pg-term-errors" hidden />
              <span class="pm-badge" data-tone="warning" id="pg-term-warnings" hidden />
            </button>
            <span class="pm-muted pm-grow pm-truncate" id="pg-status-text" aria-live="polite">
              Starting the compiler…
            </span>
            <span class="pm-muted">
              <Icon data={code} /> Fyrqo {FYRQO_VERSION}
            </span>
          </div>
        </div>
      </pm-splitter>
      <FileMenu />
      <Playground client:load />
    </section>
  )
}

/** The output side's views: the preview with its address bar, the compiled code and the islands. */
function Output() {
  return (
    <>
      <div
        class="pm-pane pm-pane-body"
        data-fill
        data-view="preview"
        style="--pm-gap: var(--pm-space-2)"
      >
        <form class="pm-cluster pm-gap-1" id="pg-address">
          <button
            type="button"
            class="pm-button"
            data-variant="ghost"
            data-size="sm"
            data-icon
            id="pg-reload"
            aria-label="Reload the preview"
          >
            <Icon data={rotateCw} />
          </button>
          <input
            class="pm-input pm-grow pm-font-mono"
            data-size="sm"
            id="pg-url"
            name="url"
            value="/"
            aria-label="Preview address"
            list="pg-routes"
          />
          <datalist id="pg-routes" />
          <a
            class="pm-button"
            data-variant="ghost"
            data-size="sm"
            data-icon
            id="pg-open"
            target="_blank"
            aria-label="Open the preview in a new tab"
            href="/playground"
            rel="noopener"
          >
            <Icon data={externalLink} />
          </a>
        </form>
        <div class="pm-alert" data-tone="danger" role="alert" id="pg-overlay" hidden>
          <div class="pm-alert-body">
            <p class="pm-alert-title" id="pg-overlay-title" />
            <pre class="pm-text-sm pm-font-mono" id="pg-overlay-text" />
            <button
              type="button"
              class="pm-button"
              data-variant="link"
              data-size="sm"
              id="pg-overlay-place"
            />
          </div>
        </div>
        <iframe class="pm-pane-body pm-surface" id="pg-frame" title="Preview" />
      </div>
      <div
        class="pm-pane pm-pane-body"
        data-fill
        data-view="compiled"
        style="--pm-gap: var(--pm-space-2)"
        hidden
      >
        <div class="pm-cluster">
          <pm-segmented label="Output for" value="dom" size="sm" id="pg-mode">
            <pm-segment value="dom">Browser (DOM)</pm-segment>
            <pm-segment value="ssr">Server (SSR)</pm-segment>
          </pm-segmented>
          <span class="pm-text-sm pm-muted" id="pg-compiled-note" />
        </div>
        <div class="pm-pane-body" id="pg-compiled" />
      </div>
      <div
        class="pm-pane-body pm-scroll-area"
        data-view="islands"
        tabindex="0"
        style="--pm-scroll-height: 100%"
        hidden
      >
        <div class="pm-stack pm-gap-2">
          <div class="pm-table-wrap">
            <table class="pm-table">
              <thead>
                <tr>
                  <th scope="col">Island</th>
                  <th scope="col">Module</th>
                  <th scope="col">Size</th>
                  <th scope="col">gzip</th>
                </tr>
              </thead>
              <tbody id="pg-islands" />
            </table>
          </div>
          <p class="pm-text-sm pm-muted">
            A component that handles an event, or reads a signal a browser changes, becomes an
            island: its module is the code that page loads. Everything else is HTML from the server.
            Sizes are of each module as compiled, before a build minifies it; the islands share
            Fyrqo's DOM runtime.
          </p>
        </div>
      </div>
    </>
  )
}
