import { minus, plus, shoppingCart, trash2 } from '@prismora/icons'
import { For, Show } from 'fyrqo'
import { useStore } from 'fyrqo/store'
import { cartStore, PRODUCTS } from '../../stores/cart.ts'
import { Icon } from '../Icon.tsx'

const money = (n: number): string => `€${n.toFixed(2)}`

/** Product grid and cart: an IndexedDB-backed store, synced across tabs. */
export function CartDemo() {
  const cart = useStore(cartStore)
  return (
    <div class="pm-split cart-demo" data-side="end" style="--pm-side: 18rem">
      <ul
        class="pm-grid pm-gap-3 products"
        data-fit
        data-min="sm"
        // biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics under list-style: none, and Prismora resets only role="list" lists
        role="list"
        aria-label="Products"
      >
        <For each={PRODUCTS}>
          {(p) => (
            <li class="pm-card product" data-size="sm">
              <div class="pm-cluster pm-gap-3">
                <div class="pm-art" data-size="sm" data-tone={p.tone} aria-hidden="true">
                  {p.name.slice(0, 1)}
                </div>
                <div class="pm-stack pm-gap-0">
                  <strong>{p.name}</strong>
                  <span class="pm-muted pm-text-sm pm-tabular">{money(p.price)}</span>
                </div>
              </div>
              <button
                type="button"
                class="pm-button"
                data-variant="soft"
                data-size="sm"
                onClick={() => cart.add(p.id)}
              >
                <Icon data={plus} /> Add
              </button>
            </li>
          )}
        </For>
      </ul>
      <section class="pm-card cart" aria-label="Cart">
        <header class="pm-cluster">
          <Icon data={shoppingCart} />
          <strong>Cart</strong>
          <span class="pm-badge" data-variant="solid">
            {cart.count.value}
          </span>
        </header>
        <Show when={cart.$hydrated.value} fallback={<p class="pm-muted">Opening IndexedDB…</p>}>
          <Show
            when={cart.lines.value.length > 0}
            fallback={<p class="pm-muted">Empty. Add something, then reload the page.</p>}
          >
            <ul
              class="pm-list" /* biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics under list-style: none, and Prismora resets only role="list" lists */
              role="list"
              aria-label="Cart lines"
            >
              <For each={cart.lines.value}>
                {(line) => (
                  <li class="pm-list-item">
                    <span class="pm-list-main">{cart.product(line.id)?.name}</span>
                    <span class="pm-list-end pm-button-group">
                      <button
                        type="button"
                        class="pm-button"
                        data-variant="outline"
                        data-size="sm"
                        data-icon
                        aria-label={`Remove one ${line.id}`}
                        onClick={() => cart.decrement(line.id)}
                      >
                        <Icon data={minus} />
                      </button>
                      <output class="pm-button" data-variant="outline" data-size="sm">
                        {line.qty}
                      </output>
                      <button
                        type="button"
                        class="pm-button"
                        data-variant="outline"
                        data-size="sm"
                        data-icon
                        aria-label={`Add one ${line.id}`}
                        onClick={() => cart.add(line.id)}
                      >
                        <Icon data={plus} />
                      </button>
                    </span>
                  </li>
                )}
              </For>
            </ul>
            <footer>
              <span>
                Total <strong class="pm-tabular">{money(cart.total.value)}</strong>
              </span>
              <button
                type="button"
                class="pm-button"
                data-variant="ghost"
                data-size="sm"
                onClick={cart.clear}
              >
                <Icon data={trash2} /> Clear
              </button>
            </footer>
          </Show>
        </Show>
      </section>
    </div>
  )
}

/** A separate island elsewhere on the page, reading the same cart. */
export function CartBadge() {
  const cart = useStore(cartStore)
  return (
    <a class="pm-button cart-badge" data-variant="outline" data-size="sm" href="#cart-demo">
      <Icon data={shoppingCart} />
      <span>Cart</span>
      <span class="pm-badge" data-variant="solid">
        {cart.count.value}
      </span>
    </a>
  )
}
