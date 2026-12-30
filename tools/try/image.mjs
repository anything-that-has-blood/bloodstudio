// Row 0.2: the image starts with an empty folder, as on a server, and keeps everything in that folder.
//
//   sh tools/build.sh && sh tools/image.sh && node tools/try/image.mjs [IMAGE]
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { atEnd, forgive, freePort, shoot, soundFor, until, visit, walk } from './kit.mjs'

const image = process.argv[2] ?? 'bloodstudio'
const name = `studio-try-${process.pid}`
const port = await freePort()
const home = `http://localhost:${port}`
const docker = (...words) => execFileSync('docker', words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const inside = (...words) => docker('exec', '--user', 'app', name, ...words)
const said = () => {
  const out = spawnSync('docker', ['logs', name], { encoding: 'utf8' })
  return out.stdout + out.stderr
}
const begin = () => docker('run', '--detach', '--name', name, '--publish', `127.0.0.1:${port}:8090`, '--volume', `${name}:/app/data`, '--memory', '2g', '--env', `ORIGIN=${home}`, image)
const healthy = () => until(() => docker('inspect', name, '--format', '{{.State.Health.Status}}') === 'healthy', () => `not healthy: ${said()}`, 60_000)
atEnd(() => {
  spawnSync('docker', ['rm', '--force', name])
  spawnSync('docker', ['volume', 'rm', name])
})
let page

await walk({
  'it starts with an empty folder and says that it is well': async () => {
    begin()
    await healthy()
  },
  'the owner gets in with the link of the log': async () => {
    page = await visit()
    await page.goto(await until(() => said().match(/http\S+\/welcome\/\S+/)?.[0], 'no link'))
    await page.getByLabel('Choose a password').fill('a boat with sails')
    await page.getByRole('button', { name: 'Keep it and go in' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click()
    await page.getByText('It is there and waits for work').waitFor()
    await soundFor(page, 'Settings of the image')
    await shoot(page, 'image')
  },
  'nothing in it runs as root, and the data is closed to others': async () => {
    const users = docker('top', name, '-eo', 'uid,pid,args').split('\n').slice(1)
    assert(users.length >= 3, users.join('\n'))
    for (const line of users) assert(!/^\s*0\s/.test(line), line)
    assert.match(docker('exec', name, 'sh', '-c', 'grep -h CapBnd /proc/1/status'), /0000000000000000/)
    assert.equal(inside('stat', '-c', '%a', '/app/data/studio.db'), '600')
  },
  'it can build with Blood and has a browser': async () => {
    const steps = 'set -e; d=$(mktemp -d); cd $d; printf "namespace hello\\n\\npub fn main() needs { std.sys.Stdio } { let _ = std.sys.Stdio.write_out(\\"it builds\\") catch { _ => () } }\\n" > hello.blood; blood run hello.blood; rm -r $d; chromium --version; clang --version; wasm-ld --version'
    const got = inside('sh', '-c', steps)
    for (const part of ['it builds', 'Chromium', 'clang version', 'LLD']) assert(got.includes(part), got)
  },
  'it stops quickly, and another one goes on with the same folder and login': async () => {
    const from = Date.now()
    docker('stop', '--time', '20', name)
    assert(Date.now() - from < 8000, `it took ${Date.now() - from} ms to stop`)
    docker('rm', name)
    begin()
    await healthy()
    await page.reload()
    await page.getByText('It is there and waits for work').waitFor()
    assert(!said().includes('/welcome/'), 'it gives a link again')
    forgive('ERR_')
  },
})
