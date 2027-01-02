// Row 4.4: a game is there at once after a change, and a moment later it starts faster, without a stop for whoever plays it.
import assert from 'node:assert/strict'
import { ask, bring } from './part.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'

let studio
let page

/** Opens the game and waits until it runs. `size` is what a browser loads that does not know it yet, as the page says it. */
const opened = async () => {
  await page.goto(`${studio.at}/play`)
  await page.getByTitle('The game', { exact: true }).waitFor()
  const frame = await until(async () => page.frames().find((one) => one.url().includes('/look/')), 'the game is in its frame')
  // It says so after its first picture.
  await frame.waitForFunction(() => document.documentElement.dataset.state === 'running', undefined, { timeout: 90_000 })
  const size = await frame.evaluate(() => {
    const { code, packs } = JSON.parse(document.querySelector('#files').textContent)
    return [code, ...packs].reduce((all, one) => all + one.size, 0)
  })
  return { address: frame.url().split('?')[0], size }
}

await walk({
  'one plays a game as soon as it is built': async () => {
    ;({ studio, page } = await bring({ env: { FAST: '' }, visitor: { width: 800, height: 500 } }))
    await page.goto(`${studio.at}/play`)
    await until(async () => (await studio.whole()).play, 'the whole game is built', 180_000)
    assert((await studio.whole()).work.some((w) => w.kind === 'fast'), 'the faster one is on its way')
    studio.before = await opened()
  },
  'it is built again meanwhile, and the open game goes on': async () => {
    await page.evaluate(() => (document.querySelector('iframe').dataset.same = 'yes'))
    // Without a graphics card an open game takes all of the processor, and the build lets it go first. A browser does not draw what nobody sees.
    const seen = (is) => page.evaluate((is) => (document.querySelector('iframe').style.display = is ? '' : 'none'), is)
    await seen(false)
    await until(async () => (await studio.whole()).work.length === 0, 'the faster one is built', 300_000)
    await seen(true)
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
