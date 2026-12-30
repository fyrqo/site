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
  maximize,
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
import { NATIVE } from '../../lib/runtimes.ts'
import { canonical, PLAYGROUND_PREVIEW_ORIGIN } from '../../lib/site.ts'
import { SIZES } from '../../playground/regions.ts'

export const head = {
  title: 'Playground · Fyrqo',
  description:
    'Fyrqo apps you edit and run in your browser: the real compiler and server, a live preview, the compiled output and the islands.',
  links: canonical('/playground'),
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
      <pm-tree label="Files of the example" id="pg-tree" />
    </pm-context-menu>
  )
}

/** The menu of the file tree. */
function FileMenu() {
  return (
    <pm-menu id="pg-file-menu">
      <button type="button" role="menuitem" data-action="new-file">
        <Icon data={filePlus} />
        New file
      </button>
      <button type="button" role="menuitem" data-action="new-folder">
        <Icon data={folderPlus} />
        New folder
      </button>
      <button type="button" role="menuitem" data-action="rename" aria-keyshortcuts="F2">
        <Icon data={pencil} />
        Rename
        <kbd class="pm-kbd">F2</kbd>
      </button>
      <button type="button" role="menuitem" data-action="duplicate">
        <Icon data={copy} />
        Duplicate
      </button>
      <button
        type="button"
        role="menuitem"
        data-action="delete"
        data-tone="danger"
        aria-keyshortcuts="Delete"
      >
        <Icon data={trash2} />
        Delete
        <kbd class="pm-kbd">Del</kbd>
      </button>
    </pm-menu>
  )
}

/** A split view's place in the first paint (src/styles/playground.css), before its element is there. */
const at = (percent: number) => `--pg-at: ${percent}%`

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
        <div class="pm-brand pm-grow">
          <a href="/" aria-label="Fyrqo home">
            <Logo id="logo-playground" />
          </a>
          <span class="pm-stack pm-gap-0">
            <h1 class="pm-text-md pm-font-display">Playground</h1>
            <span class="pm-text-xs pm-muted">Fyrqo {FYRQO_VERSION}</span>
          </span>
        </div>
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
              Pages, loaders, actions, endpoints, middleware, streaming and islands run here as they
              do on a server. From <code>fyrqo.config.ts</code> the preview reads the main options
              of <code>navigation</code> and <code>app.islands.lifecycle</code>. Use a local build
              for all others, including plugins and stylesheet splitting.
            </p>
            <p class="pm-muted">
              The core repository’s <code>examples/</code> folder covers more features. Run locally
              for <a href="/docs/i18n">translation</a>, the{' '}
              <For each={NATIVE}>
                {(r) => (
                  <>
                    <a href={`/docs/${r.doc}`}>{r.name} runtime</a>,{' '}
                  </>
                )}
              </For>
              <a href="/docs/realtime">realtime channels</a>, <code>fyrqo/client</code>,{' '}
              <code>fyrqo/image</code>, <code>fyrqo/plugins</code>, npm packages, JSON imports and
              paths built at run time.
            </p>
            <p class="pm-muted">
              What a browser does differently from a server: the app's requests to other sites
              follow the browser's cross-origin rules (CORS); its cookies are its own, kept for this
              tab until Reset or another example, apart from this site's; and a preview opened in a
              new tab works while this tab stays open, which serves it. Code from a shared link is
              shown first, and runs when you choose to run it.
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
      class="pm-pane pm-surface pm-gap-1"
      data-fill
      data-inset
      id="pg-terminal"
      aria-labelledby="pg-term-title"
    >
      <div class="pm-cluster pm-gap-1">
        <strong class="pm-text-sm" id="pg-term-title">
          Terminal
        </strong>
        {/* In a box of its own, the select is as wide as its longest choice; the filter takes the rest. */}
        <div>
          <select
            class="pm-select"
            data-size="sm"
            id="pg-term-source"
            aria-label="Show in the terminal"
          >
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
      >
        <ol
          // biome-ignore lint/a11y/noRedundantRoles: [role="list"] is Prismora's list reset (no markers, no indent).
          role="list"
          class="pm-stack pm-gap-0 pm-text-xs pm-font-mono"
          id="pg-term"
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
      class="pm-pane pm-gap-2"
      data-screen
      data-inset
      id="pg"
      data-test="playground"
      data-preview-origin={PLAYGROUND_PREVIEW_ORIGIN}
    >
      <pm-segmented label="Region" value="preview" size="sm" id="pg-tabs" full>
        <For each={TABS}>{(t) => <pm-segment value={t.value}>{t.label}</pm-segment>}</For>
      </pm-segmented>
      <pm-splitter
        class="pm-pane-body"
        id="pg-side-split"
        position={SIZES.side}
        style={at(SIZES.side)}
        min={14}
        max={40}
        label="Examples"
        flush
      >
        <aside slot="start" class="pm-pane pm-surface pm-gap-2" data-fill data-inset id="pg-side">
          <SideHead />
          <nav class="pm-nav pm-pane-body pm-scroll-area" aria-label="Examples" tabindex="0">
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
                            href={`/playground#example=${e.id}`}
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
        <div slot="end" class="pm-pane pm-gap-2" data-fill id="pg-work">
          {/* The title and actions line up with the edges of the framed regions under them. */}
          <div class="pm-cluster">
            <div class="pm-stack pm-gap-0">
              <h2 class="pm-text-md" id="pg-title">
                {first?.title}
              </h2>
              <span class="pm-text-sm pm-muted" id="pg-description">
                {first?.description}{' '}
                <a id="pg-doc" href={first?.doc}>
                  Docs
                </a>
              </span>
            </div>
            <span class="pm-spacer" />
            {/* A plain toolbar: on a narrow screen it scrolls sideways, its edge fading, instead of running off it. */}
            <div class="pm-toolbar" data-plain role="toolbar" aria-label="Example">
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
            position={SIZES.terminal}
            style={at(SIZES.terminal)}
            min={20}
            max={90}
            label="Editor and preview"
            flush
          >
            <div slot="start" class="pm-pane" data-fill>
              <pm-splitter
                class="pm-pane-body"
                id="pg-split"
                position={SIZES.split}
                style={at(SIZES.split)}
                min={20}
                max={80}
                label="Code"
                flush
              >
                <div
                  slot="start"
                  class="pm-pane pm-surface pm-gap-1"
                  data-fill
                  data-inset
                  id="pg-code"
                >
                  <div class="pm-cluster pm-gap-1 pm-text-sm">
                    <p class="pm-font-mono" id="pg-crumbs">
                      {first?.open
                        .replace(/^src\//, '')
                        .split('/')
                        .join(' › ')}
                    </p>
                    <pm-copy-button id="pg-copy-path" value={first?.open} label="Copy path" />
                  </div>
                  <p class="pm-visually-hidden" id="pg-editor-hint">
                    Tab indents. To leave the editor, press Escape, then Tab.
                  </p>
                  <div class="pm-pane-body" id="pg-editor" data-state="loading">
                    <p class="pm-muted pm-text-sm" data-show="loading">
                      Loading the editor and the compiler…
                    </p>
                    <div class="pm-stack pm-gap-2" data-show="error">
                      <p class="pm-text-sm">
                        The playground could not load: offline, blocked, or the site was updated
                        while this page was open.
                      </p>
                      <p>
                        <a class="pm-button" data-size="sm" href="/playground">
                          Reload the playground
                        </a>
                      </p>
                    </div>
                  </div>
                </div>
                <div
                  slot="end"
                  class="pm-pane pm-surface pm-gap-2"
                  data-fill
                  data-inset
                  id="pg-out"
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
          {/* The terminal names itself; here it is an icon with its error and warning counts. */}
          <div class="pm-cluster pm-gap-2 pm-text-xs" id="pg-status">
            <button
              type="button"
              class="pm-button"
              data-variant="ghost"
              data-size="sm"
              id="pg-term-toggle"
              aria-controls="pg-terminal"
              aria-expanded="true"
              aria-label="Terminal"
              title="Terminal"
            >
              <Icon data={squareTerminal} />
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
      <div class="pm-pane pm-pane-body pm-gap-2" data-fill data-view="preview">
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
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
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
            hidden
            rel="noopener"
          >
            <Icon data={externalLink} />
          </a>
          <button
            type="button"
            class="pm-button"
            data-variant="ghost"
            data-size="sm"
            data-icon
            id="pg-full"
            aria-label="Show the preview full screen"
            title="Full screen"
            hidden
          >
            <Icon data={maximize} />
          </button>
        </form>
        <div class="pm-alert" data-tone="danger" role="alert" id="pg-overlay" hidden>
          <div class="pm-alert-body">
            <p class="pm-alert-title" id="pg-overlay-title" />
            <pre
              class="pm-text-sm pm-font-mono"
              id="pg-overlay-text"
              tabindex="0"
              aria-describedby="pg-overlay-title"
            />
            <button
              type="button"
              class="pm-button"
              data-variant="link"
              data-size="sm"
              id="pg-overlay-place"
            />
          </div>
        </div>
        <section
          class="pm-alert"
          data-tone="warning"
          aria-labelledby="pg-shared-title"
          id="pg-shared"
          hidden
        >
          <div class="pm-alert-body pm-stack pm-gap-2">
            <p class="pm-alert-title" id="pg-shared-title">
              Shared code, not run yet
            </p>
            <p id="pg-shared-text">Someone shared this code. Read it before you run it.</p>
            <p>
              <button type="button" class="pm-button" data-size="sm" id="pg-shared-run">
                Run this shared code
              </button>
            </p>
          </div>
        </section>
        {/* Stands in for the app until its first page is there. */}
        <div class="pm-pane pm-pane-body pm-surface pm-gap-3" data-inset id="pg-wait">
          <p class="pm-muted pm-text-sm">Starting the preview…</p>
          <span class="pm-skeleton" data-shape="heading" />
          <span class="pm-skeleton" data-shape="text" data-width="long" />
          <span class="pm-skeleton" data-shape="text" data-width="half" />
        </div>
        <iframe class="pm-pane-body pm-surface" id="pg-frame" title="Preview" hidden />
      </div>
      <div class="pm-pane pm-pane-body pm-gap-2" data-fill data-view="compiled" hidden>
        <div class="pm-cluster">
          <pm-segmented label="Output for" value="dom" size="sm" id="pg-mode">
            <pm-segment value="dom">Browser (DOM)</pm-segment>
            <pm-segment value="ssr">Server (SSR)</pm-segment>
          </pm-segmented>
          <span class="pm-text-sm pm-muted" id="pg-compiled-note" />
        </div>
        <div class="pm-pane-body" id="pg-compiled" />
      </div>
      <div class="pm-pane-body pm-scroll-area" data-view="islands" tabindex="0" hidden>
        <div class="pm-stack pm-gap-2">
          <section class="pm-table-wrap" tabindex="0" aria-label="Island modules">
            <table class="pm-table">
              <thead>
                <tr>
                  <th scope="col">Islands</th>
                  <th scope="col">Module</th>
                  <th scope="col">Module size</th>
                  <th scope="col">gzip</th>
                </tr>
              </thead>
              <tbody id="pg-islands" />
            </table>
          </section>
          <p class="pm-text-sm pm-muted">
            A component that uses events, signals, stores or a hook like <code>onMount</code>{' '}
            becomes an island: its module is the code that page loads. Everything else is HTML from
            the server. Sizes are of each module as compiled, before a build minifies it; the
            islands share Fyrqo's DOM runtime.
          </p>
        </div>
      </div>
    </>
  )
}
