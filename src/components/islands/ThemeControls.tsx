import { monitor, moon, sun } from '@prismora/icons'
import { For } from 'fyrqo'
import { useStore } from 'fyrqo/store'
import { type Mode, prefsStore, SURFACES, type Surface, transition } from '../../stores/prefs.ts'
import { Icon } from '../Icon.tsx'

const MODES = [
  { id: 'light' as Mode, label: 'Light', icon: sun },
  { id: 'dark' as Mode, label: 'Dark', icon: moon },
  { id: 'system' as Mode, label: 'System', icon: monitor },
]

/**
 * Colour mode and Prismora surface, from one global persisted store. The pressed look follows `<html data-mode>` and
 * `data-surface` (site.css), which the no-flash script sets before first paint, so the saved choice shows at once,
 * before this island wakes up; the script sets `aria-pressed` to match when the document is parsed.
 */
export function ThemeControls(props: { surfaces?: boolean; labels?: boolean }) {
  const prefs = useStore(prefsStore)
  return (
    <div class="theme-controls">
      <fieldset class="seg">
        <legend class="sr-only">Colour mode</legend>
        <For each={MODES}>
          {(m) => (
            <button
              type="button"
              class="seg-btn"
              data-mode-option={m.id}
              title={m.label}
              aria-label={props.labels ? undefined : `${m.label} mode`}
              aria-pressed={prefs.mode.value === m.id ? 'true' : 'false'}
              onClick={() => transition(() => (prefs.mode.value = m.id))}
            >
              <Icon data={m.icon} />
              {props.labels ? <span>{m.label}</span> : null}
            </button>
          )}
        </For>
      </fieldset>
      {props.surfaces ? (
        <fieldset class="seg">
          <legend class="sr-only">Surface</legend>
          <For each={SURFACES}>
            {(s: Surface) => (
              <button
                type="button"
                class="seg-btn"
                data-surface-option={s}
                aria-pressed={prefs.surface.value === s ? 'true' : 'false'}
                onClick={() => transition(() => (prefs.surface.value = s))}
              >
                {s}
              </button>
            )}
          </For>
        </fieldset>
      ) : null}
    </div>
  )
}
