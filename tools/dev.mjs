// See dev.sh.
import { spawn } from 'node:child_process'
import { mkdirSync, watch } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const port = process.env.PORT ?? '8090'
const pagePort = process.env.PAGE_PORT ?? '5190'
const env = { ...process.env, PORT: port, PAGE_PORT: pagePort, DATA: process.env.DATA ?? join(root, '.data'), PAGE: join(root, 'web') }
const run = (command, args, cwd = root) => spawn(command, args, { cwd, env, stdio: 'inherit' })
const ended = (child) => new Promise((done) => (child.exitCode ?? child.signalCode) === null ? child.once('exit', done) : done(child.exitCode))
mkdirSync(join(root, 'bin'), { recursive: true })

let studio
let stale = true
let busy = false

/** One build at a time. A file that changes meanwhile starts another one. */
async function build() {
  if (busy) return
  busy = true
  while (stale) {
    stale = false
    const begin = Date.now()
    if ((await ended(run('blood', ['build', 'cli', '--dev', '-o', 'bin/bloodstudio-dev']))) !== 0) continue
    if (studio) {
      studio.kill('SIGTERM')
      await ended(studio)
    }
    studio = run(join(root, 'bin/bloodstudio-dev'), ['local'])
    console.log(`Built in ${((Date.now() - begin) / 1000).toFixed(1)} s. The page is http://localhost:${pagePort}`)
  }
  busy = false
}

for (const folder of ['cli', 'server', 'runner']) {
  watch(join(root, folder), { recursive: true }, (_, name) => {
    if (!name?.endsWith('.blood')) return
    stale = true
    setTimeout(build, 50)
  })
}
const page = run('npx', ['vite'], join(root, 'web'))
const stop = () => {
  for (const one of [studio, page]) one?.kill('SIGTERM')
  process.exit()
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop)
await build()
