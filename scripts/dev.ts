/**
 * `bun run dev [--port n]`: compiles the docs content, watches it, and runs `fyrqo dev`.
 * Content changes regenerate src/generated/*, which the dev server picks up and live-reloads.
 */
const args = process.argv.slice(2)
const content = Bun.spawn(['bun', 'scripts/build-content.ts', '--watch'], {
  stdio: ['inherit', 'inherit', 'inherit'],
})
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
