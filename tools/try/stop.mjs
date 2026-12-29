// Row 1.5: a helper stops when the person says so or its time ends, and what works stays.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { engines } from './game.mjs'
import { shoot, start, until, walk } from './kit.mjs'
import { ask, bring, work } from './part.mjs'

const script = join(import.meta.dirname, 'scripts/slow.mjs')
let studio
let page
const alive = () => {
  try {
    return execFileSync('pgrep', ['-f', script], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

const begin = async (words) => {
  await page.goto(`${studio.at}/part/jump/game`)
  await page.getByLabel('What should be different?').fill(words)
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await until(async () => (await page.locator('.film li').count()) >= 1, 'the first step', 90_000)
}

await walk({
  'the person says something, and the helper hears it': async () => {
    ;({ studio, page } = await bring({ script }))
    await begin('Higher, please.')
    await page.getByRole('button', { name: 'Say something' }).click()
    await page.getByLabel('What you want to say').fill('Not too high!')
    await page.getByRole('dialog').getByRole('button', { name: 'Send' }).click()
    await page.getByText('I heard: Not too high!').waitFor()
  },
  'more time is there at once': async () => {
    await page.getByRole('button', { name: 'Add 10 minutes' }).click()
    await page.getByText(/of 30 minutes$/).waitFor()
    await shoot(page, 'stop-more-time')
  },
  'it stops at once, and its first step stays': async () => {
    assert.notEqual(alive(), '')
    const at = Date.now()
    await page.getByRole('button', { name: 'Stop and show me' }).click()
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor()
    assert(Date.now() - at < 8000, `it took ${Date.now() - at} ms`)
    assert.equal(alive(), '', 'the helper still runs')
    const v = (await studio.whole()).versions[0]
    assert.equal(v.state, 'new')
    assert.equal(v.trouble, '')
    assert.equal(v.steps.length, 1)
    await shoot(page, 'stop-stopped')
  },
  'when the time ends it stops by itself': async () => {
    // One minute is the shortest time. The page offers five and more.
    await ask(studio.home, 'POST', `/projects/${studio.id}/parts/jump/ask`, { from: '', words: 'Higher.', minutes: 1 })
    const v = await until(async () => {
      const now = (await studio.whole()).versions[0]
      return now.state === 'new' && now
    }, 'the end of its time', 100_000)
    assert(v.ended - v.begun < 75_000, `it had ${v.ended - v.begun} ms`)
    assert.equal(v.steps.length, 1)
    assert.equal(alive(), '')
  },
  'the end of the studio is the end of the helper, and the step stays': async () => {
    await begin('Once more.')
    assert.notEqual(alive(), '')
    await page.goto('about:blank')
    await studio.stop('SIGKILL')
    await until(() => alive() === '', 'the helper ends', 10_000)
    const again = await start({ data: studio.data, env: { ENGINES: engines, WORK: work } })
    const v = await until(async () => {
      const now = (await ask(again.home, 'GET', `/projects/${studio.id}`)).versions[0]
      return now.state === 'new' && now
    }, 'the version after a new start', 30_000)
    assert.equal(v.words, 'Once more.')
    assert.equal(v.steps.length, 1)
    assert(v.steps[0].picture)
  },
})
