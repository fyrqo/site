import { SURFACES } from '@prismora/elements/theme'
import { For } from 'fyrqo'
import { CartBadge, CartDemo } from '../../components/islands/Cart.tsx'
import { NavLab } from '../../components/islands/NavLab.tsx'
import { ResourceDemo } from '../../components/islands/Resource.tsx'
import { TodoDemo } from '../../components/islands/Todos.tsx'

export const head = {
  title: 'Showcase: global state & persistence · Fyrqo',
  description:
    'Live demos of Fyrqo stores: an IndexedDB cart synced across tabs, URL-synced filters, localStorage todos, cached async data, and Prismora theme preferences.',
}

export default function Showcase() {
  return (
    <>
      <section class="page-hero">
        <p class="eyebrow">Showcase</p>
        <h1>State that follows you everywhere</h1>
        <p class="pm-lead">
          Every demo below is a separate island with its own small chunk. They share global stores,
          persist to the browser, and stay in sync across tabs. Open this page twice, side by side.
        </p>
        <div class="showcase-badge">
          <CartBadge />
          <span class="muted">← a different island, same cart store</span>
        </div>
      </section>

      <section class="pm-site-section showcase" data-space="sm">
        <article class="demo-block" id="cart-demo">
          <header>
            <div>
              <h2>Shopping cart</h2>
              <p class="muted">
                <code>defineStore</code> + <code>storage: 'indexeddb'</code>. Reload: it's still
                there. Add in one tab: the other updates.
              </p>
            </div>
            <span class="pm-badge">IndexedDB · BroadcastChannel</span>
          </header>
          <CartDemo />
        </article>

        <div class="demo-pair">
          <article class="demo-block">
            <header>
              <div>
                <h2>Todos</h2>
                <p class="muted">
                  Saved to localStorage. The filter is a <code>searchParam</code>: try it, then copy
                  the URL.
                </p>
              </div>
              <span class="pm-badge">localStorage · URL</span>
            </header>
            <TodoDemo />
          </article>

          <article class="demo-block">
            <header>
              <div>
                <h2>Async data</h2>
                <p class="muted">
                  <code>resource()</code> with a session cache: revisit this page and it renders
                  instantly, then revalidates.
                </p>
              </div>
              <span class="pm-badge">sessionStorage · SWR</span>
            </header>
            <ResourceDemo />
          </article>
        </div>

        <article class="demo-block">
          <header>
            <div>
              <h2>Global preferences</h2>
              <p class="muted">
                Prismora's theme controller, the same one as the switch in the header. Change it
                here and the header updates, along with every other tab.
              </p>
            </div>
            <span class="pm-badge">saved · no flash on load</span>
          </header>
          <div class="theme-controls">
            <pm-theme-switch show-labels />
            <pm-segmented label="Surface" data-theme="surface" value="flat">
              <For each={SURFACES}>{(s) => <pm-segment value={s}>{s}</pm-segment>}</For>
            </pm-segmented>
          </div>
          <div class="surface-preview">
            <div class="pm-card">
              <header>
                <span class="pm-card-title">A Prismora card</span>
                <span class="pm-card-description">Painted by the surface you picked.</span>
              </header>
              <div class="surface-preview-actions">
                <button type="button" class="pm-button" data-variant="solid">
                  Primary
                </button>
                <button type="button" class="pm-button" data-variant="soft">
                  Soft
                </button>
                <button type="button" class="pm-button" data-variant="outline">
                  Outline
                </button>
              </div>
            </div>
          </div>
        </article>

        <article class="demo-block" id="nav-lab">
          <header>
            <div>
              <h2>Navigation lab</h2>
              <p class="muted">
                This site uses client navigation: links update the page in place, and only what
                changed is touched. Turn on the slow network to see the loading bar, the bolt badge
                for slow loads and the docs skeleton. Then use your browser's back button.
              </p>
            </div>
            <span class="pm-badge">navigation state · guards · +loading</span>
          </header>
          <NavLab />
        </article>

        <article class="demo-block how">
          <h2>How it's wired</h2>
          <div class="pm-prose">
            <p>
              Each store is a module-level <code>defineStore()</code>. Islands call{' '}
              <code>useStore()</code> and get the same instance, because the browser keeps one per
              page. On the server every request gets its own, so no state leaks between users. Read
              the <a href="/docs/state-management">state management</a> and{' '}
              <a href="/docs/persistence">persistence</a> guides.
            </p>
          </div>
        </article>
      </section>
    </>
  )
}
