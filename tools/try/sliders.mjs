// Row 1.3: a person moves a slider, the game follows at once, and the number becomes a version in the code.
import assert from 'node:assert/strict'
import { git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { bring, frameOf } from './part.mjs'

let studio
let page
let folder
let version
/** Moves a slider as the arrow keys do. */
const move = async (name, to) => {
  const slider = page.getByRole('slider', { name })
  await slider.fill(String(to))
}
const says = (name) => page.locator('.slider', { hasText: name }).locator('output').textContent()

await walk({
  'a slider moves the game that runs, without a build': async () => {
    ;({ studio, page, folder } = await bring())
    await page.goto(`${studio.at}/part/stairs`)
    await page.getByRole('slider', { name: 'Pace' }).waitFor({ timeout: 40_000 })
    assert.equal(await says('Pace'), '2.4')
    const address = frameOf(page).url()
    // A picture of the game takes longer here than on a computer with a graphics card, so its frames count and not the time.
    await frameOf(page).evaluate(() => {
      addEventListener('message', (e) => String(e.data?.bloodbit).includes('set pace') && (window.asked ??= turns))
      const knobs = (words) => JSON.parse(words.slice(words.indexOf('{'))).knobs ?? []
      bloodbit.onmessage = (words) => {
        if (words.includes('{') && knobs(words).some((k) => k.name === 'pace' && Number(k.value) === 4)) window.had ??= turns
      }
    })
    await move('Pace', 4)
    assert.equal(await says('Pace'), '4')
    await page.getByRole('button', { name: 'Keep as a version' }).waitFor()
    const { asked, had } = await frameOf(page).evaluate(() => ({ asked: window.asked, had: window.had }))
    console.log(`     the game had it after ${had - asked} of its pictures`)
    // At 60 pictures in a second this is a tenth of one.
    assert(had - asked <= 6)
    assert.equal(frameOf(page).url(), address, 'it was built again')
    await soundFor(page, 'A moved slider')
    await shoot(page, 'sliders')
  },
  'one click goes back to the numbers of the game': async () => {
    await page.getByRole('button', { name: 'Back to the game' }).click()
    await until(async () => (await says('Pace')) === '2.4', 'the old number')
    await page.getByRole('button', { name: 'Keep as a version' }).waitFor({ state: 'detached' })
  },
  'it keeps the number as a version': async () => {
    await move('Pace', 3.5)
    await page.getByRole('button', { name: 'Keep as a version' }).click()
    await page.getByText(/Mechanic, version 1, new/).waitFor()
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor()
    await until(async () => (await studio.whole()).work.length === 0, 'the version is built', 120_000)
    version = (await studio.whole()).versions[0]
    assert.equal(version.trouble, '')
    assert(version.picture)
    await page.getByText(/2\.4.*3\.5/).first().waitFor()
  },
  'the number is in the code, and nothing else changed': async () => {
    const changed = git(folder, 'diff', '--unified=0', 'HEAD', `refs/studio/${version.id}`).split('\n').filter((l) => /^[+-][^+-]/.test(l))
    assert.deepEqual(changed, ['-const WALK: f32 = 2.4', '+const WALK: f32 = 3.5'])
    assert.equal(git(folder, 'status', '--short'), '')
  },
  'the version opens with its number, and that is no change': async () => {
    await page.reload()
    await page.getByRole('slider', { name: 'Pace' }).waitFor({ timeout: 40_000 })
    assert.equal(await says('Pace'), '3.5')
    assert.equal(await page.getByRole('button', { name: 'Keep as a version' }).count(), 0)
    await soundFor(page, 'A version with other numbers')
    await shoot(page, 'sliders-kept')
  },
  'a setting without a number in the code says so': async () => {
    await page.goto(`${studio.at}/part/stairs/game`)
    await page.getByRole('checkbox', { name: 'Walks alone' }).waitFor({ timeout: 40_000 })
    await page.getByRole('checkbox', { name: 'Walks alone' }).uncheck()
    await page.getByRole('button', { name: 'Keep as a version' }).click()
    await page.getByText('The game itself has no such number. Ask a helper to give it one.').waitFor({ timeout: 60_000 })
    await shoot(page, 'sliders-no-number')
  },
})
