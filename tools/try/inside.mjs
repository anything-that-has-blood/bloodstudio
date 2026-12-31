// Row 1.1: a game may lie in a folder of a repository that holds more. Only that folder counts, and nothing beside it changes.
import assert from 'node:assert/strict'
import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { engines, git } from './game.mjs'
import { shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { many } from './many.mjs'
import { ask, work } from './part.mjs'

// On a Mac the folder for temporary files has two names, and the studio says the true one.
const top = realpathSync(many())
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
