// Row 1.8: a version goes into the game, or away. The checks of the game decide with, and the files of the person are safe.
import assert from 'node:assert/strict'
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

let studio
let page
let folder
const file = (name) => readFileSync(join(folder, name), 'utf8')
const versions = async () => (await studio.whole()).versions
const settled = async (id) =>
  until(async () => {
    const whole = await studio.whole()
    const v = whole.versions.find((one) => one.id === id)
    return whole.work.length === 0 && !['making', 'going in'].includes(v.state) && v
  }, 'the version is there', 180_000)
const jump = async (height) => {
  const { id } = await ask(studio.home, 'POST', `/projects/${studio.id}/parts/jump/ask`, { from: '', words: `jump ${height}`, minutes: 5 })
  const v = await settled(id)
  assert.equal(v.trouble, '')
  return id
}

await walk({
  'a version that breaks the game does not go in, and says which check failed': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/jump.mjs') }))
    const head = git(folder, 'rev-parse', 'HEAD')
    const id = await jump('0.1')
    await page.goto(`${studio.at}/part/jump/${id}`)
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await page.getByText('The game is built with this version, and its own checks run.').waitFor()
    await shoot(page, 'put-going-in')
    await page.getByRole('alert').getByText(/somebody who knows the way wins/).waitFor({ timeout: 120_000 })
    assert.equal(git(folder, 'rev-parse', 'HEAD'), head)
    assert.equal(git(folder, 'status', '--short'), '')
    await soundFor(page, 'A version that breaks the game')
    await shoot(page, 'put-refused')
  },
  'it can be thrown away, and brought back': async () => {
    await page.getByRole('button', { name: 'Throw it away' }).click()
    await page.getByRole('button', { name: 'Bring it back' }).click()
    await page.getByText(/version 1, new/).waitFor()
    await page.getByRole('button', { name: 'Throw it away' }).click()
    await page.getByText('Version 1 is thrown away.').waitFor()
    const [gone] = await versions()
    assert.equal(gone.state, 'out')
    // Its address still says what became of it, and does not show another version in its place.
    await page.goto(`${studio.at}/part/jump/${gone.id}`)
    await page.getByText('Version 1 is thrown away. Go to Jump').waitFor()
    await page.getByRole('button', { name: 'Bring it back' }).click()
    await page.getByRole('button', { name: 'Throw it away' }).click()
    await page.getByText('Version 1 is thrown away.').waitFor()
  },
  'a good one goes in within a minute, as one commit with the words of the person': async () => {
    const id = await jump('1.5')
    // Work of the person that is not committed yet, in another file.
    appendFileSync(join(folder, 'README.md'), 'My own words.\n')
    await page.goto(`${studio.at}/part/jump/${id}`)
    const begin = Date.now()
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await versions())[0].state === 'in', 'it is in the game', 120_000)
    console.log(`     it was in after ${Math.round((Date.now() - begin) / 1000)} s`)
    assert(Date.now() - begin < 60_000)
    assert.match(file('game/game.blood'), /const JUMP: f32 = 1\.5\n/)
    assert.equal(git(folder, 'log', '-1', '--format=%s'), 'Jump: jump 1.5')
    assert.equal(git(folder, 'status', '--short').trim(), 'M README.md')
    assert.match(file('README.md'), /My own words\./)
    await page.getByText('Mechanic, as it is in the game').waitFor()
    await until(async () => (await studio.whole()).work.length === 0, 'the game is built again', 120_000)
    await shoot(page, 'put-in')
  },
  'a file that the person changes just now is not written over': async () => {
    const { id } = await ask(studio.home, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
    await settled(id)
    appendFileSync(join(folder, 'game/game.blood'), '// Half a thought\n')
    await page.goto(`${studio.at}/part/stairs/${id}`)
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await page.getByRole('alert').getByText('game/game.blood').waitFor({ timeout: 120_000 })
    assert.match(file('game/game.blood'), /Half a thought/)
    assert.match(file('game/game.blood'), /WALK: f32 = 2\.4/)
    await shoot(page, 'put-own-work')
    git(folder, 'checkout', 'game/game.blood')
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await versions()).find((v) => v.id === id).state === 'in', 'it goes in now', 120_000)
    assert.match(file('game/game.blood'), /WALK: f32 = 3\.0/)
    assert.match(file('game/game.blood'), /JUMP: f32 = 1\.5/)
  },
})
