/**
 * `bun run dev [--port n]`: compiles the docs content, watches it, and runs `fyrqo dev` once the first compile is
 * done (the content is compiled once, not again by `bun run content`). Content changes regenerate src/generated/*,
 * which the dev server picks up and live-reloads.
 */
const args = process.argv.slice(2)
let built = () => {}
const first = new Promise<void>((resolve) => {
  built = resolve
})
const content = Bun.spawn(['bun', 'scripts/build-content.ts', '--watch'], {
  stdio: ['inherit', 'inherit', 'inherit'],
  ipc(message) {
    if (message === 'built') built()
  },
})
await Promise.race([first, content.exited])
if (content.exitCode !== null) process.exit(content.exitCode)
const server = Bun.spawn(['bun', 'x', 'fyrqo', 'dev', ...args], {
  stdio: ['inherit', 'inherit', 'inherit'],
})
const stop = () => {
  content.kill()
  server.kill()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
process.exitCode = await server.exited
content.kill()

export {}
