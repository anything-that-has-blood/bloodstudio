// Row 1.1: a game may lie in a folder of a repository that holds more. Only that folder counts, and nothing beside it changes.
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENGINE, engines, game, git } from './game.mjs'
import { folder, shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { ask, work } from './part.mjs'

/** A repository with two games, a page about both, and sounds that belong to the other one. */
const many = () => {
  const at = join(folder('many'), 'my-games')
  cpSync(game(), at, { recursive: true })
  const all = readdirSync(at).filter((name) => name !== '.git')
  git(at, 'rm', '-rq', '--cached', '.')
  const one = folder('one')
  for (const name of all) renameSync(join(at, name), join(one, name))
  for (const inside of ['three-embers', 'other-game']) cpSync(one, join(at, inside), { recursive: true, filter: (path) => !path.endsWith('.gitmodules') })
  writeFileSync(join(at, 'other-game/bark.ogg'), 'a sound of the other game')
  // What somebody drew before the game was there is no part of it, and the sandbox does not know it.
  mkdirSync(join(at, 'three-embers/docs/ideas'), { recursive: true })
  writeFileSync(join(at, 'three-embers/docs/ideas/a-valley.jpg'), 'a picture of an idea')
  writeFileSync(join(at, 'README.md'), 'Two games.\n')
  writeFileSync(
    join(at, '.gitmodules'),
    ['other-game', 'three-embers'].map((name) => `[submodule "${name}/bloodbit"]\n\tpath = ${name}/bloodbit\n\turl = https://github.com/anything-that-has-blood/bloodbit.git\n`).join(''),
  )
  git(at, 'config', 'user.name', 'Somebody')
  git(at, 'config', 'user.email', 'somebody@localhost')
  git(at, 'add', '-A')
  for (const name of ['other-game', 'three-embers']) git(at, 'update-index', '--add', '--cacheinfo', `160000,${ENGINE},${name}/bloodbit`)
  git(at, 'commit', '-qm', 'Two games')
  return at
}

const top = many()
const inside = join(top, 'three-embers')
let studio
let page
let id
const whole = () => ask(studio.home, 'GET', `/projects/${id}`)
const quiet = () => until(async () => (await whole()).work.length === 0 && whole(), 'all work is done', 300_000)

await walk({
  'a folder with several games says which ones there are': async () => {
    studio = await start({ env: { ENGINES: engines, WORK: work } })
    page = await visit()
    await page.goto(studio.home)
    await page.getByLabel('Folder or address').fill(top)
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByText(`There are 2 games in this folder: other-game and three-embers. Give the folder of one of them, such as ${top}/other-game.`).waitFor()
    await shoot(page, 'inside-which')
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Take it off the list' }).click()
  },
  'the folder of one brings only that one, with its pictures': async () => {
    await page.getByLabel('Folder or address').fill(inside)
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByRole('heading', { name: 'Three Embers' }).waitFor()
    id = page.url().split('/p/')[1].split('/')[0]
    const p = await quiet()
    assert.equal(p.trouble, '')
    assert.equal(p.folder, inside)
    assert.deepEqual(p.parts.map((one) => one.name).sort(), ['Carry', 'Jump', 'Lost', 'Ranger', 'Stairs', 'Steps'])
    assert(p.parts.flatMap((one) => one.owns).every((o) => !o.startsWith('three-embers') && !o.startsWith('other-game')))
    assert.equal(p.portraits.length, 6)
    await soundFor(page, 'A game in a folder')
    await shoot(page, 'inside')
  },
  'a version goes into its folder, and nothing beside it changes': async () => {
    // Work on the other game that is not in the history yet.
    writeFileSync(join(top, 'other-game/README.md'), 'My own words.\n')
    const made = await ask(studio.home, 'POST', `/projects/${id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '2.6' }], words: 'pace 2.6' })
    await quiet()
    await ask(studio.home, 'POST', `/versions/${made.id}/put`)
    const p = await quiet()
    const v = p.versions.find((one) => one.id === made.id)
    assert.deepEqual([v.state, v.trouble], ['in', ''])
    assert.equal(git(top, 'diff', '--name-only', 'HEAD^', 'HEAD'), 'three-embers/game/game.blood')
    assert.match(readFileSync(join(inside, 'game/game.blood'), 'utf8'), /= 2\.6/)
    assert.equal(git(top, 'status', '--porcelain'), 'M other-game/README.md')
  },
  'a part says when the game does not build, and why': async () => {
    const file = join(inside, 'game/game.blood')
    writeFileSync(file, readFileSync(file, 'utf8').replace('const JUMP: f32 =', 'const JUMP: str ='))
    git(top, 'commit', '-qam', 'A mistake')
    await ask(studio.home, 'POST', `/projects/${id}/again`)
    await quiet()
    await page.goto(`${studio.home}/p/${id}/part/jump`)
    await page.getByRole('alert').getByText(/This does not build/).waitFor()
    await soundFor(page, 'A part of a game that does not build')
    await shoot(page, 'inside-trouble')
  },
})
