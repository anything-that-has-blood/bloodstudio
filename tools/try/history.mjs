// Row 2.6: a person sees what went into the game, goes back, and forward again: with the whole game, and with one part.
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
const jump = () => readFileSync(join(folder, 'game/game.blood'), 'utf8').match(/const JUMP: f32 = (\S+)/)[1]
const quiet = () => until(async () => !(await studio.whole()).work.some((w) => ['put', 'back', 'numbers'].includes(w.kind)), 'the work is done', 150_000)
const state = async () => (await studio.whole()).versions[0].state
/** Waits until a version is there, and puts it in the game with the button. */
const putIn = async (part, path, body) => {
  const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/${part}/${path}`, { from: '', ...body })
  const made = async () => (await studio.whole()).versions.find((v) => v.id === id)
  await until(async () => (await made()).ready && (await made()).state === 'new', 'the version can go in', 150_000)
  await press(part, id)
  return id
}
const press = async (part, id) => {
  await page.goto(`${studio.at}/part/${part}/${id}`)
  await page.getByRole('button', { name: 'Put it in the game' }).click()
  await until(async () => (await studio.whole()).versions.find((v) => v.id === id).state === 'in', 'it is in the game', 150_000)
  await quiet()
}
const back = async (words) => {
  const line = page.getByRole('listitem').filter({ hasText: words }).first()
  await line.getByRole('button', { name: 'Go back to this' }).click()
  await page.getByText('Building and checking the game as it was').waitFor()
  await quiet()
  assert.equal((await studio.whole()).trouble, '')
}

await walk({
  'what went in is there, with its picture': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/jump.mjs') }))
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
  'one part goes back when its old version goes in again, and the other parts stay as they are': async () => {
    const old = (await studio.whole()).versions.find((v) => v.words === 'pace 3').id
    const newer = await putIn('stairs', 'keep', { values: [{ name: 'pace', value: '2.8' }], words: 'pace 2.8' })
    assert.equal(pace(), '2.8')
    await putIn('jump', 'ask', { words: 'jump 1.5', minutes: 5 })
    assert.deepEqual([pace(), jump()], ['2.8', '1.5'])
    await press('stairs', old)
    assert.deepEqual([pace(), jump()], ['3.0', '1.5'])
    const states = Object.fromEntries((await studio.whole()).versions.map((v) => [v.id, v.state]))
    assert.deepEqual([states[old], states[newer]], ['in', 'was in'])
    assert.equal(git(folder, 'status', '--short'), '')
    assert.equal(git(folder, 'log', '-1', '--format=%s'), 'Stairs: pace 3')
    await page.getByText('Mechanic, as it is in the game').waitFor()
    await shoot(page, 'history-part')
  },
})
