import {
  arrowLeft,
  copy,
  download,
  externalLink,
  filePlus,
  folderDown,
  folderPlus,
  pencil,
  rotateCcw,
  rotateCw,
  share2,
  trash2,
} from '@prismora/icons'
import { For } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { Playground } from '../../components/islands/Playground.tsx'
import { examples } from '../../generated/playground.ts'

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

/** The views of the output side; on a phone the code is one more of them. */
const VIEWS = [
  { value: 'preview', label: 'Preview' },
  { value: 'console', label: 'Console' },
  { value: 'compiled', label: 'Compiled' },
  { value: 'islands', label: 'Islands' },
]

/**
 * The playground: what the page renders is its frame, the example list and the empty panes; the Playground island
 * loads the editor, the compiler and the server that fill them (public/playground/rt, built by
 * scripts/build-playground.ts). Without JavaScript the list still links to each example's docs.
 */
export default function PlaygroundPage() {
  return (
    <section class="pm-page" data-width="full" style="--pm-gap: var(--pm-space-3)">
      <header class="pm-stack pm-gap-1">
        <h1 class="pm-page-title">Playground</h1>
        <p class="pm-muted">
          Small Fyrqo apps, compiled by Fyrqo's compiler and served by its request handler, both
          running in your browser. Edit a file and the preview follows; nothing is sent to a server.
        </p>
      </header>
      <div class="pm-pane" id="pg" data-test="playground" style="--pm-pane-offset: 13rem">
        <div class="pm-master-detail pm-pane-body" id="pg-layout" style="--pm-master: 16rem">
          <nav
            class="pm-nav pm-scroll-area"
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
          <div class="pm-pane" data-fill id="pg-detail" style="--pm-gap: var(--pm-space-2)">
            <div class="pm-cluster">
              <button
                type="button"
                class="pm-button pm-detail-back"
                data-variant="ghost"
                data-size="sm"
                id="pg-back"
              >
                <Icon data={arrowLeft} />
                Examples
              </button>
              <div class="pm-stack pm-gap-0 pm-grow">
                <strong id="pg-title">{first?.title}</strong>
                <span class="pm-text-sm pm-muted" id="pg-description">
                  {first?.description}{' '}
                  <a id="pg-doc" href={first?.doc}>
                    Docs
                  </a>
                </span>
              </div>
              <div class="pm-cluster pm-gap-1">
                <button
                  type="button"
                  class="pm-button"
                  data-variant="ghost"
                  data-size="sm"
                  id="pg-share"
                  disabled
                >
                  <Icon data={share2} />
                  Share
                </button>
                <button
                  type="button"
                  class="pm-button"
                  data-variant="ghost"
                  data-size="sm"
                  id="pg-reset"
                  disabled
                >
                  <Icon data={rotateCcw} />
                  Reset
                </button>
                <button
                  type="button"
                  class="pm-button"
                  data-variant="ghost"
                  data-size="sm"
                  id="pg-zip"
                  disabled
                >
                  <Icon data={download} />
                  Zip
                </button>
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
            <pm-segmented label="View" value="code" size="sm" id="pg-views-narrow" hidden>
              <pm-segment value="code">Code</pm-segment>
              <For each={VIEWS}>{(v) => <pm-segment value={v.value}>{v.label}</pm-segment>}</For>
            </pm-segmented>
            <pm-splitter
              class="pm-pane-body"
              id="pg-split"
              position="50"
              min="20"
              max="80"
              label="Code"
            >
              <div
                slot="start"
                class="pm-pane"
                data-fill
                id="pg-code"
                style="--pm-gap: var(--pm-space-2)"
              >
                <nav
                  class="pm-cluster pm-gap-1 pm-text-sm"
                  aria-label="Open file"
                  style="padding-inline: var(--pm-space-2)"
                >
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
                id="pg-out"
                style="--pm-gap: var(--pm-space-2)"
              >
                <pm-segmented label="Output" value="preview" size="sm" id="pg-views">
                  <For each={VIEWS}>
                    {(v) => <pm-segment value={v.value}>{v.label}</pm-segment>}
                  </For>
                </pm-segmented>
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
                  class="pm-pane-body pm-scroll-area"
                  data-view="console"
                  tabindex="0"
                  style="--pm-scroll-height: 100%"
                  hidden
                >
                  <p class="pm-muted pm-text-sm" id="pg-console-empty">
                    What the preview's pages and its server log, and their errors, show here.
                  </p>
                  <ol
                    // biome-ignore lint/a11y/noRedundantRoles: [role="list"] is Prismora's list reset (no markers, no indent).
                    role="list"
                    class="pm-stack pm-gap-1 pm-text-sm pm-font-mono"
                    style="--pm-density: 0.5"
                    id="pg-console"
                    aria-live="polite"
                  />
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
                      A component that handles an event, or reads a signal a browser changes,
                      becomes an island: its module is the code that page loads. Everything else is
                      HTML from the server. Sizes are of each module as compiled, before a build
                      minifies it; the islands share Fyrqo's DOM runtime.
                    </p>
                  </div>
                </div>
              </div>
            </pm-splitter>
          </div>
        </div>
      </div>
      <p class="pm-text-sm pm-muted">
        Everything an example does runs here for real: pages, loaders, actions, endpoints,
        middleware, streaming and islands. Not in the playground:{' '}
        <a href="/docs/i18n">translation</a> (its catalogs are written to disk by the CLI), the{' '}
        <a href="/docs/rust-backend">Rust runtime</a> and{' '}
        <a href="/docs/realtime">realtime channels</a> (WebSocket servers). The examples in the core
        repository's <code>examples/</code> folder have them.
      </p>
      <FileMenu />
      <Playground client:load />
    </section>
  )
}
