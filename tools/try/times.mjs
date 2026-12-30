// Row 0.5: a changed line is in the studio of a developer within 5 s. The CI measures the way to the image by itself.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { atEnd, folder, forgive, freePort, root, until, visit, walk } from './kit.mjs'

/** An answer of the program that each change writes a word into. */
const SAID = 'Say where the game is:'
const copy = join(homedir(), '.cache/studio-try/times')
let page
let home
const change = (path, from, to) => {
  const text = readFileSync(join(copy, path), 'utf8')
  assert(text.includes(from), `${path} has no ${from}`)
  writeFileSync(join(copy, path), text.replace(from, to))
}
const within5 = async (what, act, seen) => {
  const begin = performance.now()
  act()
  await seen()
  const took = performance.now() - begin
  console.log(`     ${what}: ${(took / 1000).toFixed(1)} s`)
  assert(took < 5000, `${what} took ${Math.round(took)} ms`)
}

await walk({
  'the studio of a developer starts with one command': async () => {
    rmSync(join(copy, 'web/src'), { recursive: true, force: true })
    for (const path of execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter((one) => one && existsSync(join(root, one)))) {
      mkdirSync(dirname(join(copy, path)), { recursive: true })
      copyFileSync(join(root, path), join(copy, path))
    }
    if (!existsSync(join(copy, 'web/node_modules'))) symlinkSync(join(root, 'web/node_modules'), join(copy, 'web/node_modules'))
    const [PORT, PAGE_PORT] = [await freePort(), await freePort()]
    home = `http://localhost:${PAGE_PORT}`
    const child = spawn('sh', ['tools/dev.sh'], { cwd: copy, env: { ...process.env, PORT, PAGE_PORT, DATA: folder('times') }, stdio: ['ignore', 'pipe', 'pipe'] })
    let said = ''
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (text) => (said += text))
    atEnd(async () => {
      child.kill('SIGTERM')
      await new Promise((done) => setTimeout(done, 1500))
    })
    await until(async () => (await fetch(`${home}/api/me`).catch(() => undefined))?.ok, 'the studio answers', 240_000).catch((error) => {
      throw new Error(`${error.message}\n${said}`)
    })
    page = await visit()
    await page.goto(`${home}/settings`)
    await page.getByRole('heading', { name: 'Settings' }).first().waitFor({ timeout: 60_000 })
  },
  'a changed line of the page is there within 5 s': async () => {
    await within5('the page', () => change('web/src/pages/settings.tsx', 'title="Settings"', 'title="Preferences"'), () => page.getByRole('heading', { name: 'Preferences' }).first().waitFor())
  },
  'a changed line of the program is there within 5 s': async () => {
    // A line inside a function. A changed constant takes about 2 s more, because Blood then looks at all that uses it.
    const seen = (word) => () =>
      until(async () => {
        const answer = await fetch(`${home}/api/workspaces/home/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"from":""}' }).catch(() => undefined)
        return (await answer?.text())?.includes(word)
      }, `the program says ${word}`, 60_000)
    change('server/studio.blood', SAID, `${SAID} One`)
    await seen('One')()
    for (const [old, word] of [['One', 'Two'], ['Two', 'Three']]) await within5('the program', () => change('server/studio.blood', `${SAID} ${old}`, `${SAID} ${word}`), seen(word))
    // The page asked while the program began again.
    forgive('50')
  },
})
