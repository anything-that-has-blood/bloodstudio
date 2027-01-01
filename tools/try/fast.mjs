// Row 4.4: a game is there at once after a change, and a moment later it starts faster, without a stop for whoever plays it.
import assert from 'node:assert/strict'
import { ask, bring, drawn } from './part.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'

let studio
let page

/** What the browser loads for a game until it draws, from a page that it does not know yet. */
const opened = async () => {
  const sizes = []
  const note = async (answer) => answer.url().endsWith('.pack') && sizes.push(Number((await answer.allHeaders())['content-length'] ?? 0))
  page.on('response', note)
  await page.goto(`${studio.at}/play`)
  await page.getByTitle('The game', { exact: true }).waitFor()
  await until(async () => (await drawn(page)) > 40, 'the game is on the screen', 60_000)
  page.off('response', note)
  const frame = page.frames().find((one) => one.url().includes('/look/'))
  const ready = await frame.evaluate(() => Math.round(performance.now()))
  return { address: frame.url().split('?')[0], size: sizes.reduce((all, one) => all + one, 0), ready }
}

await walk({
  'one plays a game as soon as it is built': async () => {
    ;({ studio, page } = await bring({ env: { FAST: '' }, visitor: { width: 1100, height: 700 } }))
    await page.goto(`${studio.at}/play`)
    await until(async () => (await studio.whole()).play, 'the whole game is built', 180_000)
    studio.before = await opened()
    assert((await studio.whole()).work.some((w) => w.kind === 'fast'), 'the faster one is on its way')
  },
  'it is built again meanwhile, and the open game goes on': async () => {
    await page.evaluate(() => (document.querySelector('iframe').dataset.same = 'yes'))
    await until(async () => (await studio.whole()).work.length === 0, 'the faster one is built', 300_000)
    assert.equal(await page.locator('iframe[data-same]').count(), 1, 'the game began anew')
    await soundFor(page, 'Play, after the game became faster')
  },
  'whoever opens it now gets the faster one': async () => {
    const now = await opened()
    assert.notEqual(now.address, studio.before.address)
    assert(now.size > 0 && now.size < studio.before.size * 0.7, `it is smaller: ${JSON.stringify([studio.before, now])}`)
    console.log(`     ${Math.round(studio.before.size / 1000)} KB, and then ${Math.round(now.size / 1000)} KB`)
    await shoot(page, 'fast')
  },
  'the same state is not built a third time': async () => {
    await ask(studio, 'POST', `/projects/${studio.id}/play`)
    await until(async () => (await studio.whole()).work.length === 0, 'nothing is built', 60_000)
    assert.equal((await opened()).address, (await opened()).address)
  },
})
