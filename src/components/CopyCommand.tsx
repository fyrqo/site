/**
 * A shell command with Prismora's copy button. No island: `<pm-copy-button>` copies and confirms by itself, and the
 * Elements island defines it when it comes into view. Without JavaScript the command is still there to select.
 */
export function CopyCommand(props: { command: string }) {
  return (
    <div class="copy-command">
      <span class="prompt" aria-hidden="true">
        $
      </span>
      <code>{props.command}</code>
      <pm-copy-button value={props.command} label="Copy command" />
    </div>
  )
}
