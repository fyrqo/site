import { textSize } from '../prefs.ts'

export function TextSize() {
  return (
    <button
      aria-pressed={textSize.value === 'large'}
      onClick={() => (textSize.value = textSize.value === 'large' ? 'normal' : 'large')}
    >
      Larger text
    </button>
  )
}
