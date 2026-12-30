// Row 2.6: a person sees what went into the game, goes back, and forward again.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

let studio
let page
let folder
const pace = () => readFileSync(join(folder, 'game/game.blood'), 'utf8').match(/const WALK: f32 = (\S+)/)[1]
const quiet = () => until(async () => !(await studio.whole()).work.some((w) => ['put', 'back', 'numbers'].includes(w.kind)), 'the work is done', 150_000)
const state = async () => (await studio.whole()).versions[0].state
const back = async (words) => {
  const line = page.getByRole('listitem').filter({ hasText: words }).first()
  await line.getByRole('button', { name: 'Go back to this' }).click()
  await page.getByText('Building and checking the game as it was').waitFor()
  await quiet()
  assert.equal((await studio.whole()).trouble, '')
}

await walk({
  'what went in is there, with its picture': async () => {
    ;({ studio, page, folder } = await bring())
    page.on('dialog', (d) => d.accept())
    const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
    await until(async () => (await studio.whole()).versions[0].picture, 'the version has a picture', 90_000)
    await ask(studio, 'POST', `/versions/${id}/put`)
    await quiet()
    assert.equal(await state(), 'in')
    await page.goto(studio.at)
    await page.getByRole('link', { name: 'History', exact: true }).click()
    await page.getByRole('link', { name: 'Stairs: pace 3' }).waitFor()
    assert.equal(await page.locator('.past img').count(), 1)
    await soundFor(page, 'History')
    await shoot(page, 'history')
  },
  'going back makes the game what it was, and loses nothing': async () => {
    assert.equal(pace(), '3.0')
    const before = Number(git(folder, 'rev-list', '--count', 'HEAD'))
    await back('A new game')
    assert.equal(pace(), '2.4')
    assert.equal(Number(git(folder, 'rev-list', '--count', 'HEAD')), before + 1)
    assert.equal(git(folder, 'status', '--short'), '')
    assert.equal(await state(), 'was in')
    await page.getByText('Back to: A new game').waitFor()
  },
  'and forward again': async () => {
    await back('Stairs: pace 3')
    assert.equal(pace(), '3.0')
    assert.equal(await state(), 'in')
  },
})
