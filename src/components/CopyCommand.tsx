/**
 * A shell command: Prismora's code block as a command (`prompt`, `compact`), the same element as every other piece of
 * code on the site. Its prompt is drawn, not copied; Copy sits at the end of the line. Before the element is defined,
 * and with no script, the command shows with its prompt, to select.
 */
export function CopyCommand(props: { command: string }) {
  return (
    <pm-code-block compact prompt="$" language="shell" label="">
      {props.command}
    </pm-code-block>
  )
}
