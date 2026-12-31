// Row 1.2: one mechanic alone in the page. It is played with keys, stands still, goes on step by step, and slower.
import assert from 'node:assert/strict'
import { apart, bring, frameOf, moves, picture } from './part.mjs'
import { forgive, shoot, sleep, soundFor, until, walk } from './kit.mjs'

let studio
let page

await walk({
  'a part opens alone, with only its own settings': async () => {
    ;({ studio, page } = await bring())
    await page.goto(`${studio.at}/part/jump`)
    await page.getByRole('heading', { name: 'Jump', level: 1 }).waitFor()
    await page.getByText('This part has no sliders.').waitFor({ timeout: 40_000 })
    assert.equal(await page.getByText('It begins in a moment').count(), 0)
    assert.equal(await page.getByRole('slider').count(), 0)
    await soundFor(page, 'A mechanic')
    await shoot(page, 'mechanic')
  },
  'one click writes the wish for sliders, and one can still change it': async () => {
    await page.getByRole('button', { name: 'Ask for sliders' }).click()
    const field = page.getByLabel('What should be different?')
    assert.match(await field.inputValue(), /^Give this part sliders/)
    assert(await field.evaluate((el) => el === document.activeElement), 'the field has the keys')
    await field.fill('')
  },
  'the game is closed off from the studio': async () => {
    const inside = await frameOf(page).evaluate(async () => {
      const get = (what) => { try { return String(what()) } catch (error) { return error.name } }
      return {
        origin: self.origin,
        cookies: get(() => document.cookie),
        parent: get(() => parent.document.title),
        api: await fetch('/api/workspaces/home/projects').then((r) => `${r.status}`, (error) => error.name),
      }
    })
    assert.equal(inside.origin, 'null')
    assert.equal(inside.cookies, 'SecurityError')
    assert.equal(inside.parent, 'SecurityError')
    // The answer has no word that lets this origin read it.
    assert.equal(inside.api, 'TypeError')
    forgive('/api/workspaces/home/projects')
  },
  'it can be played: a key makes the ranger jump': async () => {
    const before = await picture(page)
    await page.locator('.stage').click()
    await page.keyboard.down('w')
    await sleep(1500)
    await page.keyboard.up('w')
    assert(await moves(page, before), 'nothing moved')
    await shoot(page, 'mechanic-played')
  },
  'it stands still, takes one step, and goes on': async () => {
    await page.goto(`${studio.at}/part/stairs`)
    await page.getByRole('slider', { name: 'Pace' }).waitFor({ timeout: 40_000 })
    await page.getByRole('button', { name: 'Stand still' }).click()
    await page.getByRole('button', { name: 'Go on' }).waitFor()
    // Without a graphics card the last pictures come late.
    await sleep(2500)
    const still = await picture(page)
    await shoot(page, 'mechanic-still')
    await sleep(1000)
    assert(!(await moves(page, still, 0)), `it moves although it stands still: ${apart(still, await picture(page))} of 100`)
    for (let i = 0; i < 8; i++) {
      await page.getByRole('button', { name: 'One step on' }).click()
      await sleep(250)
    }
    assert(await moves(page, still), 'a step changes nothing')
    await page.getByRole('button', { name: 'Go on' }).click()
    await page.getByRole('button', { name: 'Stand still' }).waitFor()
  },
  'it goes slower, and from the beginning again': async () => {
    const speed = page.getByRole('group', { name: 'Speed' })
    await speed.getByRole('button', { name: '1/4' }).click()
    assert.equal(await speed.getByRole('button', { name: '1/4' }).getAttribute('aria-pressed'), 'true')
    await page.getByRole('button', { name: 'From the beginning' }).click()
    await sleep(500)
    await page.getByRole('slider', { name: 'Pace' }).waitFor()
  },
  'the next part opens in the same frame, without a wait': async () => {
    const begin = Date.now()
    await page.getByRole('navigation').getByRole('link', { name: /Carry/ }).click()
    await page.getByRole('button', { name: 'Take all again' }).waitFor()
    assert(Date.now() - begin < 4000, `it took ${Date.now() - begin} ms`)
    await until(async () => (await page.getByRole('slider').count()) === 0, 'the sliders of the last part')
  },
  'on a phone it has its place too': async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('heading', { name: 'Carry', level: 1 }).waitFor()
    await soundFor(page, 'A mechanic on a phone')
    await shoot(page, 'mechanic-phone')
  },
})
