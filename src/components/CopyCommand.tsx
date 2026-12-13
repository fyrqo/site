/**
 * A shell command with Prismora's copy button (`.pm-shell-command`). No island: `<pm-copy-button>` copies and confirms
 * by itself, and the Elements island defines it when it comes into view. Without JavaScript the command is still there
 * to select (the prompt is drawn, so it is not selected with it).
 */
export function CopyCommand(props: { command: string }) {
  return (
    <div class="pm-shell-command" data-prompt="$">
      <code>{props.command}</code>
      <pm-copy-button value={props.command} label="Copy command" />
    </div>
  )
}
