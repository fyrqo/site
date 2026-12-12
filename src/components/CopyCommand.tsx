import { check, copy } from '@prismora/icons'
import { signal } from 'fyrqo'
import { Icon } from '../Icon.tsx'

export function CopyCommand(props: { command: string }) {
  const copied = signal(false)
  const onCopy = async () => {
    await navigator.clipboard.writeText(props.command)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1600)
  }
  return (
    <div class="copy-command">
      <span class="prompt" aria-hidden="true">
        $
      </span>
      <code>{props.command}</code>
      <button
        type="button"
        class="copy-btn"
        aria-label={copied.value ? 'Copied' : 'Copy command'}
        onClick={onCopy}
      >
        <Icon data={copied.value ? check : copy} />
      </button>
    </div>
  )
}
