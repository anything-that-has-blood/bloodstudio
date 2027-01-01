// Row 3.5: the studio is on a server, and the helper on the computer of the owner, with its own login there.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { engines, git } from './game.mjs'
import { atEnd, folder, program, shoot, soundFor, until, walk } from './kit.mjs'
import { many } from './many.mjs'
import { ask, bring, colours, inImage, work } from './part.mjs'

let studio
let page
let at
let version
let far
/** The folder for data of the computer of the owner. The studio is on the same one here, but knows nothing of it. */
const own = folder('own')
const kept = join(work, 'far')
const mine = () => join(kept, 'projects', studio.id, 'game')

/** Starts the program there, as the settings say it. */
const connect = (script, ...words) => {
  const child = spawn(program, ['connect', ...words], {
    env: { ...process.env, XDG_DATA_HOME: own, WORK: kept, ENGINES: engines, HELPER: `node ${join(import.meta.dirname, 'own-helper.mjs')} ${join(import.meta.dirname, 'scripts', script)}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let said = ''
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (text) => (said += text))
  const ended = new Promise((done) => child.on('exit', done))
  atEnd(() => child.kill('SIGKILL'))
  return { child, said: () => said, ended, stop: async (signal = 'SIGTERM') => (child.kill(signal), await ended) }
}
const key = () => JSON.parse(readFileSync(join(own, 'bloodstudio/computers', readdirSync(join(own, 'bloodstudio/computers'))[0]), 'utf8')).key
const internal = (path, body, method = 'POST') => fetch(`${studio.home}/internal/${path}`, { method, headers: { 'content-type': 'application/json', 'x-runner-key': key() }, ...(body ? { body: JSON.stringify(body) } : {}) })
const newest = async () => (await studio.whole()).versions[0]
const send = async (words, part = 'jump') => {
  await page.goto(`${studio.at}/part/${part}`)
  await page.getByLabel('What should be different?').fill(words)
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
}

await walk({
  'the settings give a command that connects a computer, once': async () => {
    ;({ studio, page, folder: at } = await bring({ mode: 'serve', env: inImage ? {} : { FENCE: 'off' } }))
    await page.goto(`${studio.home}/settings`)
    await page.getByText(/^There is none yet|^Helpers are off/).waitFor()
    await page.getByRole('button', { name: 'Connect a computer' }).click()
    const words = (await page.locator('.command').innerText()).split(' ')
    assert.deepEqual(words.slice(0, 3), ['bloodstudio', 'connect', studio.home])
    await shoot(page, 'runner-code')
    far = connect('steps.mjs', ...words.slice(2))
    await page.getByText('Connected', { exact: true }).waitFor()
    await page.getByRole('button', { name: /^Your own helper on / }).waitFor()
    assert.equal(await page.locator('.command').count(), 0, 'the code is still there')
    await soundFor(page, 'Computers')
    await shoot(page, 'runner')
    const again = spawnSync(program, ['connect', ...words.slice(2)], { env: { ...process.env, XDG_DATA_HOME: folder('other') }, encoding: 'utf8' })
    assert.equal(again.status, 1)
    assert.match(again.stderr, /used already/)
    assert.equal(statSync(join(own, 'bloodstudio/computers')).mode & 0o77, 0, 'others there can read the key')
  },
  'a helper there makes a version, with a picture of each step': async () => {
    await send('It should jump higher. It feels heavy.')
    await page.getByText(/being made by Your own helper on /).waitFor()
    const film = page.locator('.film li')
    await until(async () => (await film.count()) >= 1, 'the first step', 240_000)
    await shoot(page, 'runner-steps')
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 120_000 })
    version = await newest()
    assert.equal(version.trouble, '')
    assert.equal(version.steps.length, 3)
    assert.equal((await studio.whole()).ideas.length, 1)
    assert((await colours(page, version.picture)).length)
    assert.equal(new Set([(await studio.whole()).page, ...version.steps.map((s) => s.page)]).size, 4, 'each step has a page of its own')
  },
  'the files of the game went there, and not its history': async () => {
    assert.equal(git(mine(), 'rev-list', '--count', 'refs/studio/have'), '1')
    assert.equal(git(mine(), 'log', '-1', '--format=%an %s', 'refs/studio/have'), 'studio The game')
    assert.equal(git(mine(), 'show', 'refs/studio/have:game/game.blood').includes('const JUMP: f32 = 1.25'), true)
  },
  'what it makes goes into the game as any other': async () => {
    await far.stop()
    far = connect('jump.mjs', studio.home)
    await ask(studio, 'POST', `/versions/${version.id}/out`)
    await send('jump 1.5')
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 120_000 })
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await newest()).state !== 'going in', 'it is in', 180_000)
    const { state, trouble } = await newest()
    assert.equal(state, 'in', trouble)
    const see = (...words) => (inImage ? studio.inside('git', '-C', at, ...words) : git(at, ...words))
    assert.match(see('show', 'HEAD:game/game.blood'), /const JUMP: f32 = 1\.5/)
    assert.match(see('log', '-1', '--format=%s'), /Jump: jump 1\.5/)
    assert.equal(see('diff', '--name-only', 'HEAD^', 'HEAD'), 'game/game.blood')
    assert.equal(see('status', '--porcelain', '--ignore-submodules'), '')
  },
  'a helper there finds more parts, and they go into the game': async () => {
    await far.stop()
    far = connect('more-far.mjs', studio.home)
    await page.goto(studio.at)
    await page.getByRole('button', { name: 'Find more parts' }).click()
    await until(async () => page.getByRole('button', { name: 'Look for them' }).isEnabled(), 'the computer is there again', 40_000)
    await page.getByRole('button', { name: 'Look for them' }).click()
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 240_000 })
    const v = await newest()
    assert.deepEqual([v.trouble, v.finds.map((f) => f.id)], ['', ['rest']])
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await newest()).state !== 'going in', 'it is in', 180_000)
    assert.equal((await newest()).state, 'in', (await newest()).trouble)
    assert((await studio.whole()).parts.some((p) => p.id === 'rest'))
  },
  'when the program there ends, what the helper had made is a version': async () => {
    await far.stop()
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').fill('Again.')
    await page.getByText(/The computer “.*” is not connected/).waitFor({ timeout: 40_000 })
    assert(await page.getByRole('button', { name: 'Ask', exact: true }).isDisabled())
    await page.goto(`${studio.home}/settings`)
    await page.getByText('Not connected').waitFor()
    await shoot(page, 'runner-away')
    far = connect('endless.mjs', studio.home)
    await page.getByText('Connected', { exact: true }).waitFor()
    await send('Once more.')
    await until(async () => (await newest()).steps.some((s) => s.picture), 'a step', 120_000)
    await far.stop('SIGKILL')
    far = connect('endless.mjs', studio.home)
    await until(async () => (await newest()).state !== 'making', 'the version ends', 60_000)
    const v = await newest()
    assert.equal(v.state, 'new')
    assert.match(v.trouble, /program on that computer stopped/)
  },
  'a game that lies beside others goes there alone': async () => {
    if (inImage) return
    const top = many()
    const { id } = await ask(studio, 'POST', '/workspaces/home/projects', { from: join(top, 'three-embers') })
    const whole = () => ask(studio, 'GET', `/projects/${id}`)
    await until(async () => (await whole()).page, 'the game is there', 300_000)
    const made = await ask(studio, 'POST', `/projects/${id}/parts/jump/ask`, { from: '', words: 'It should jump higher.', minutes: 10 })
    await until(async () => (await whole()).versions[0].steps.some((s) => s.picture), 'a step', 240_000)
    await ask(studio, 'POST', `/versions/${made.id}/stop`)
    await until(async () => (await whole()).versions[0].state === 'new', 'it ends', 60_000)
    const there = join(kept, 'projects', id, 'game')
    assert.deepEqual(git(there, 'ls-tree', '--name-only', 'refs/studio/have').split('\n'), ['.gitmodules', 'three-embers'])
    assert.deepEqual(git(top, 'diff', '--name-only', 'HEAD', `refs/studio/${made.id}`).split('\n'), ['three-embers/game/game.blood'])
  },
  'its key opens nothing else': async () => {
    const { id } = await newest()
    for (const [path, body] of [
      ['knock', {}],
      ['who', { id: 'x', email: 'eve@yard.test' }],
      ['around', { places: [], games: [] }],
      ['done', { job: id }],
      ['say', { job: 'x', words: '' }],
      ['known', { project: studio.id, tree: 'x', program: 'x' }],
      ['shot', { job: 'x', id: '', picture: '' }],
      ['want', { job: 'x', have: '' }],
    ])
      assert.equal((await internal(path, body)).status, 404, path)
    assert.equal((await internal('claim', { kinds: ['bring', 'put', 'look'], runner: 'x', helpers: ['own'] })).status, 204)
    assert.equal((await internal('parcel/..%2fstudio.db', undefined, 'GET')).status, 400)
    for (const path of ['parcel/x-y.0', 'file/x/index.html']) assert.equal((await internal(path, undefined, path.startsWith('file') ? 'PUT' : 'GET')).status, 404, path)
    assert.equal((await fetch(`${studio.home}/api/workspaces/home/projects`, { headers: { 'x-runner-key': key() } })).status, 401)
  },
  'taken away, it is out at once': async () => {
    await page.goto(`${studio.home}/settings`)
    await page.getByRole('button', { name: 'Take away' }).click()
    await page.getByText(/^There is none yet|^Helpers are off/).waitFor()
    await far.ended
    assert.match(far.said(), /does not know this computer any more/)
    assert.equal((await internal('claim', { kinds: ['ask'], runner: 'x' })).status, 404)
  },
})
