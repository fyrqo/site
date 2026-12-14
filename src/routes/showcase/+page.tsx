import { arrowRight } from '@prismora/icons'
import { For } from 'fyrqo'
import { Icon } from '../../components/Icon.tsx'
import { CartBadge, CartDemo } from '../../components/islands/Cart.tsx'
import { NavLab } from '../../components/islands/NavLab.tsx'
import { ResourceDemo } from '../../components/islands/Resource.tsx'
import { SignalsDemo } from '../../components/islands/Signals.tsx'
import { TodoDemo } from '../../components/islands/Todos.tsx'
import { SizeMeters } from '../../components/SizeMeters.tsx'
import { showcase } from '../../generated/showcase.ts'
import { FYRQO_VERSION } from '../../generated/version.ts'
import { type DemoId, FEATURES, type Feature, GROUPS } from '../../lib/showcase.ts'

export const head = {
  title: 'Showcase: every Fyrqo feature, running · Fyrqo',
  description:
    'Every Fyrqo feature with its code: live demos on the page, and server answers recorded from a real Fyrqo build when the site was built.',
}

/** Each live demo is its own island (its own lazy chunk); the rest of the page ships no JavaScript. */
const DEMOS: Record<DemoId, () => ReturnType<typeof SignalsDemo>> = {
  signals: () => <SignalsDemo />,
  cart: () => <CartDemo />,
  todos: () => <TodoDemo />,
  resource: () => <ResourceDemo />,
  navigation: () => <NavLab />,
  sizes: () => (
    <div class="pm-stack pm-gap-3">
      <SizeMeters />
    </div>
  ),
}

/** What a card shows, in the order a reader trusts it: running here, answered by a real build, code, or not released yet. */
const KINDS = {
  live: { label: 'Live', tone: 'success' },
  recorded: { label: 'Recorded at build', tone: 'info' },
  code: { label: 'Code', tone: 'neutral' },
  next: { label: 'Next release', tone: 'warning' },
} as const
type Kind = keyof typeof KINDS

function kindOf(f: Feature): Kind {
  if (!showcase[f.id]?.released) return 'next'
  // The size meters are measured by the build, not run on the page.
  if (f.demo && f.demo !== 'sizes') return 'live'
  if (f.recordings?.length || f.demo === 'sizes') return 'recorded'
  return 'code'
}

const KIND_IDS: Kind[] = ['live', 'recorded', 'code', 'next']
const count = (k: Kind): number => FEATURES.filter((f) => kindOf(f) === k).length

export default function Showcase() {
  return (
    <>
      <section class="pm-hero">
        <p class="pm-eyebrow">Showcase</p>
        <h1 class="pm-display">Every feature, running</h1>
        <p class="pm-lead">
          Each card is one feature with the code that does it. Live demos run on this page, each a
          separate island. Server answers were recorded from a real Fyrqo {FYRQO_VERSION} build when
          this site was built: what you read is what the handler sent.
        </p>
        <div class="pm-cluster pm-justify-center" data-test="showcase-counts">
          <span class="pm-badge" data-size="md">
            {FEATURES.length} features
          </span>
          <For each={KIND_IDS}>
            {(k) => (
              <span class="pm-badge" data-size="md" data-variant="soft" data-tone={KINDS[k].tone}>
                {count(k)} {KINDS[k].label.toLowerCase()}
              </span>
            )}
          </For>
        </div>
      </section>

      <nav
        class="pm-sticky"
        aria-label="Feature groups"
        style="--pm-sticky-offset: var(--pm-header-height, 4.25rem)"
      >
        <div class="pm-container pm-cluster pm-justify-center pm-gap-1">
          <For each={GROUPS}>
            {(g) => (
              <a class="pm-button" data-variant="ghost" data-size="sm" href={`#${g.id}`}>
                {g.title}
              </a>
            )}
          </For>
        </div>
      </nav>

      <For each={GROUPS}>
        {(g) => (
          <section class="pm-site-section" id={g.id} aria-labelledby={`${g.id}-title`}>
            <div class="pm-site-intro">
              <h2 id={`${g.id}-title`}>{g.title}</h2>
              <p class="pm-lead">{g.lead}</p>
            </div>
            <div class="pm-bento">
              <For each={FEATURES.filter((f) => f.group === g.id && kindOf(f) !== 'next')}>
                {(f) => <FeatureCard feature={f} />}
              </For>
              <NextRelease
                features={FEATURES.filter((f) => f.group === g.id && kindOf(f) === 'next')}
              />
            </div>
          </section>
        )}
      </For>

      <section class="pm-site-section" data-space="sm">
        <div class="pm-site-intro">
          <p class="pm-eyebrow">Open this page twice</p>
          <h2>One store, every tab</h2>
          <p class="pm-lead">
            The cart below and the one in the demo above are different islands on the same store.
            Add from either, in either tab.
          </p>
          <div class="pm-cluster pm-justify-center">
            <CartBadge />
          </div>
        </div>
      </section>
    </>
  )
}

function FeatureCard(props: { feature: Feature }) {
  const f = props.feature
  const entry = showcase[f.id]
  const k = KINDS[kindOf(f)]
  // The two demos that need a row of their own (a shop, a navigation panel) open their group.
  const wide = f.demo === 'cart' || f.demo === 'navigation'
  return (
    <article class="pm-card" id={f.id} data-span={wide ? '12' : '6'} data-test="showcase-card">
      <header class="pm-stack pm-gap-2">
        <div class="pm-cluster">
          <span class="pm-badge" data-variant="soft" data-tone={k.tone}>
            {k.label}
          </span>
        </div>
        <h3 class="pm-card-title">{f.title}</h3>
        <p class="pm-card-description">{f.claim}</p>
      </header>
      {f.demo ? DEMOS[f.demo]() : null}
      <For each={entry?.recordings ?? []}>{(html) => <div innerHTML={html} />}</For>
      {entry?.code ? <div innerHTML={entry.code} /> : null}
      <footer>
        <a
          class="pm-button"
          data-variant="link"
          data-size="sm"
          href={entry?.href ?? `/docs/${f.doc}`}
        >
          Read the docs <Icon data={arrowRight} />
        </a>
      </footer>
    </article>
  )
}

/** The group's features that are on the core repo's main branch and not in a release yet: one line each. */
function NextRelease(props: { features: Feature[] }) {
  if (!props.features.length) return null
  return (
    <article class="pm-card" data-span="12" data-test="showcase-next">
      <header class="pm-stack pm-gap-2">
        <div class="pm-cluster">
          <span class="pm-badge" data-variant="soft" data-tone={KINDS.next.tone}>
            {KINDS.next.label}
          </span>
        </div>
        <h3 class="pm-card-title">On main, in the next release</h3>
      </header>
      {/* biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics under list-style: none, and Prismora resets only role="list" lists */}
      <ul class="pm-list" role="list">
        <For each={props.features}>
          {(f) => (
            <li class="pm-list-item" id={f.id}>
              <span class="pm-list-main">
                <span class="pm-stack pm-gap-1">
                  <span class="pm-list-heading">{f.title}</span>
                  <span class="pm-text-sm pm-muted">{f.claim}</span>
                </span>
              </span>
              <span class="pm-list-end">
                <a
                  class="pm-button"
                  data-variant="link"
                  data-size="sm"
                  href={showcase[f.id]?.href ?? `/docs/${f.doc}`}
                >
                  Docs on main <Icon data={arrowRight} />
                </a>
              </span>
            </li>
          )}
        </For>
      </ul>
    </article>
  )
}
