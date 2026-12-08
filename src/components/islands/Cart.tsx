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
    <div class="cart-demo">
      <ul class="products">
        <For each={PRODUCTS}>
          {(p) => (
            <li class="product">
              <div class="product-art" data-tone={p.tone} aria-hidden="true">
                <span>{p.name.slice(0, 1)}</span>
              </div>
              <div class="product-info">
                <strong>{p.name}</strong>
                <span>{money(p.price)}</span>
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
      <section class="cart" aria-label="Cart">
        <header>
          <Icon data={shoppingCart} />
          <strong>Cart</strong>
          <span class="pm-badge" data-variant="solid">
            {cart.count.value}
          </span>
        </header>
        <Show when={cart.$hydrated.value} fallback={<p class="muted">Opening IndexedDB…</p>}>
          <Show
            when={cart.lines.value.length > 0}
            fallback={<p class="muted">Empty. Add something, then reload the page.</p>}
          >
            <ul class="lines">
              <For each={cart.lines.value}>
                {(line) => (
                  <li>
                    <span>{cart.product(line.id)?.name}</span>
                    <span class="qty">
                      <button
                        type="button"
                        aria-label={`Remove one ${line.id}`}
                        onClick={() => cart.decrement(line.id)}
                      >
                        <Icon data={minus} />
                      </button>
                      <output>{line.qty}</output>
                      <button
                        type="button"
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
                Total <strong>{money(cart.total.value)}</strong>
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
    <a class="cart-badge" href="#cart-demo">
      <Icon data={shoppingCart} />
      <span>Cart</span>
      <span class="pm-badge" data-variant="solid">
        {cart.count.value}
      </span>
    </a>
  )
}
