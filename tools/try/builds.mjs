// Row 3.11: the computer of the owner builds and checks the games of a studio on a server, and the server only keeps them.
//
// The studio is on the same computer here, but has empty folders to work in. What it builds itself would lie there.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENGINE, engines, game, git } from './game.mjs'
import { atEnd, folder, program, shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { signIn } from './owner.mjs'
import { ask, work } from './part.mjs'

/** A commit of bloodbit from before `tools/bit web --try`. */
const OLD = '3a4e20c5278b3ebc61c0d09c4d563516061bc558'
const WAITS = 'This waits for a computer that builds it.'
const at = game()
const own = folder('own')
const place = folder('server')
let studio
let page
let me
let id
let far

const connect = (...words) => {
  const child = spawn(program, ['connect', ...words], {
    env: { ...process.env, XDG_DATA_HOME: own, WORK: join(work, 'far'), ENGINES: engines },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let said = ''
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (text) => (said += text))
  const ended = new Promise((done) => child.on('exit', done))
  atEnd(() => child.kill('SIGKILL'))
  return { said: () => said, stop: async () => (child.kill('SIGTERM'), await ended) }
}
const whole = () => ask(me, 'GET', `/projects/${id}`)
const quiet = (what) => until(async () => (await whole()).work.length === 0, what, 400_000)
const version = async (one) => (await whole()).versions.find((v) => v.id === one)
/** Numbers of the stairs as a version, written into the files. */
const pace = async (value) => {
  const made = await ask(me, 'POST', `/projects/${id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value }], words: `pace ${value}` })
  await until(async () => (await version(made.id)).ready, 'the numbers are in the files', 60_000)
  return made.id
}
const put = async (one) => {
  await page.goto(`${studio.home}/p/${id}/part/stairs/${one}`)
  await page.getByRole('button', { name: 'Put it in the game' }).click()
}
/** Anything of an engine or of a build in the folders of the server. */
const builtHere = () => {
  const out = existsSync(join(place, 'engines')) ? ['engines'] : []
  const projects = join(place, 'work/projects')
  for (const p of existsSync(projects) ? readdirSync(projects) : []) {
    for (const slot of readdirSync(join(projects, p)).filter((name) => /^slot-\d+$/.test(name))) {
      for (const name of ['dist', '.blood', 'bloodbit/tools']) if (existsSync(join(projects, p, slot, name))) out.push(`${slot}/${name}`)
    }
  }
  return out
}

const LONG = `namespace game

test "one that takes long" {
    provide { std.sys.Host } { std.sys.Clock.sleep(std.time.millis(200_000)) }
}
`

await walk({
  'a setting that nobody knows is refused at the start': async () => {
    const got = spawnSync(program, ['serve', '--data', join(folder('no'), 'data')], { env: { ...process.env, BUILDS: 'somewhere' }, encoding: 'utf8', timeout: 20_000 })
    assert.equal(got.status, 1)
    assert.match(got.stderr, /BUILDS is server or computer/)
  },
  'without a computer the game is there, and says what it waits for': async () => {
    studio = await start({ mode: 'serve', env: { BUILDS: 'computer', TRUST_PEOPLE: '1', FENCE: 'off', WORK: join(place, 'work'), ENGINES: join(place, 'engines') } })
    const { headers, cookies } = await signIn({ near: studio.home, said: studio.said })
    me = { home: studio.home, headers }
    page = await visit()
    await page.context().addCookies(cookies)
    id = (await ask(me, 'POST', '/workspaces/home/projects', { from: at })).id
    await page.goto(`${studio.home}/p/${id}`)
    await page.getByRole('heading', { name: 'Three Embers' }).waitFor()
    await page.getByText(WAITS).waitFor()
    await soundFor(page, 'A game that waits for a computer')
    await shoot(page, 'builds-waits')
    await page.goto(`${studio.home}/p/${id}/play`)
    await page.getByText(WAITS).waitFor()
    await page.goto(`${studio.home}/settings`)
    await page.getByText('Your own computers build the games').waitFor()
    await shoot(page, 'builds-settings')
  },
  'a computer that somebody connects builds it, with all pictures': async () => {
    const { code } = await ask(me, 'POST', '/computers')
    far = connect(studio.home, code)
    await page.goto(`${studio.home}/p/${id}`)
    await page.locator('.now').getByText(/^Building the game on .+, for \d+:\d\d, at most 15 minutes$/).waitFor({ timeout: 200_000 })
    await shoot(page, 'builds-step')
    await until(async () => (await whole()).page, 'the game is built', 400_000)
    await page.getByText(WAITS).waitFor({ state: 'detached' })
    await quiet('the pictures are there')
    const p = await whole()
    assert.equal(p.trouble, '')
    assert.equal(p.portraits.length, p.parts.filter((part) => part.address).length)
    assert(p.play, 'the whole game that somebody wanted to play is not there')
    await page.goto(`${studio.home}/p/${id}/part/stairs`)
    await page.locator('.stage iframe').waitFor()
    await shoot(page, 'builds-part')
    assert.deepEqual(builtHere(), [])
  },
  'its checks decide what goes into the game': async () => {
    const good = await pace('3')
    await put(good)
    await until(async () => (await version(good)).state === 'in', 'it is in', 300_000)
    assert.match(readFileSync(join(at, 'game/game.blood'), 'utf8'), /WALK: f32 = 3\.0/)
    await quiet('it is built again')
    const head = git(at, 'rev-parse', 'HEAD')
    const bad = await pace('0.01')
    await put(bad)
    await page.getByRole('alert').getByText(/its own checks, and with this version/).waitFor({ timeout: 300_000 })
    assert.equal(git(at, 'rev-parse', 'HEAD'), head)
    assert.equal((await version(bad)).state, 'new')
    await quiet('all is done')
    assert.deepEqual(builtHere(), [])
  },
  'what the computer does is shown with its name, and stops there too': async () => {
    // The checks of this small game can end before the button is pressed, so it gets one that takes long.
    writeFileSync(join(at, 'game/long_tests.blood'), LONG)
    git(at, 'add', 'game/long_tests.blood')
    git(at, 'commit', '-qm', 'A check that takes long')
    const head = git(at, 'rev-parse', 'HEAD')
    const next = await pace('2.9')
    await put(next)
    await page.locator('.now').getByText(/^Running the checks of the game on .+, for \d+:\d\d, at most 25 minutes$/).waitFor({ timeout: 120_000 })
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await until(async () => (await version(next)).state !== 'going in', 'it is out again', 15_000)
    assert.equal((await version(next)).state, 'new')
    assert.equal((await version(next)).trouble, 'This was stopped, and nothing has changed.')
    assert.equal(git(at, 'rev-parse', 'HEAD'), head)
    await until(() => /^check \w+ failed after \d+ s: This was stopped/m.test(far.said()), 'the computer stops too', 10_000)
    git(at, 'rm', '-q', 'game/long_tests.blood')
    git(at, 'commit', '-qm', 'Without it again')
    await quiet('all is done')
  },
  'while the computer is off all waits, and goes on by itself when it is back': async () => {
    await far.stop()
    await page.goto(`${studio.home}/settings`)
    await page.getByText('Not connected').waitFor({ timeout: 40_000 })
    const next = await pace('2.8')
    await put(next)
    await page.getByText(WAITS).waitFor()
    await shoot(page, 'builds-off')
    assert.equal((await version(next)).state, 'going in')
    far = connect(studio.home)
    await until(async () => (await version(next)).state === 'in', 'it goes in', 300_000)
    assert.match(readFileSync(join(at, 'game/game.blood'), 'utf8'), /WALK: f32 = 2\.8/)
    await quiet('it is built again')
  },
  'a computer that ends in the middle changes nothing, and one tries again': async () => {
    const head = git(at, 'rev-parse', 'HEAD')
    const next = await pace('3.1')
    await put(next)
    await until(async () => (await whole()).work.some((w) => w.kind === 'put' && w.state === 'running'), 'it is tried', 30_000)
    await ask(me, 'DELETE', `/computers/${(await ask(me, 'GET', '/state')).computers[0].id}`)
    await until(async () => (await version(next)).trouble, 'it says what happened', 60_000)
    assert.match((await version(next)).trouble, /^No computer is there to check this/)
    assert.equal((await version(next)).state, 'new')
    assert.equal(git(at, 'rev-parse', 'HEAD'), head)
    const { code } = await ask(me, 'POST', '/computers')
    far = connect(studio.home, code)
    await put(next)
    await until(async () => (await version(next)).state === 'in', 'it goes in', 300_000)
    await quiet('it is built again')
  },
  'one goes back to how the game was': async () => {
    const { past } = await whole()
    await ask(me, 'POST', `/projects/${id}/to`, { commit: past.at(-1).commit })
    await quiet('it is as it was')
    assert.equal((await whole()).trouble, '')
    assert.equal(git(at, 'rev-parse', 'HEAD^{tree}'), git(at, 'rev-parse', `${past.at(-1).commit}^{tree}`))
  },
  'a newer engine is tried there too, and comes into the game as one state': async () => {
    await quiet('nothing else goes on')
    git(at, 'update-index', '--cacheinfo', `160000,${OLD},bloodbit`)
    git(at, 'commit', '-qm', 'An older engine')
    const before = git(at, 'rev-parse', 'HEAD')
    await ask(me, 'POST', `/projects/${id}/again`)
    await until(async () => (await whole()).old_engine, 'it says that the engine is old', 200_000)
    await page.goto(`${studio.home}/p/${id}`)
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Bring the engine up to date' }).click()
    await until(() => git(at, 'rev-parse', 'HEAD:bloodbit') === ENGINE, 'the engine is in the game', 400_000)
    assert.equal(git(at, 'rev-parse', 'HEAD^'), before)
    assert.equal(git(at, 'diff', '--name-only', 'HEAD^', 'HEAD'), 'bloodbit')
    await quiet('it is built again')
    assert.equal((await whole()).trouble, '')
    assert.deepEqual(builtHere(), [])
  },
})
