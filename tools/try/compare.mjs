// Row 1.7: two versions side by side, at the same moment.
import assert from 'node:assert/strict'
import { shoot, sleep, soundFor, until, walk } from './kit.mjs'
import { apart, ask, bring, seen } from './part.mjs'

let studio
let page
let id
/** Both games at one second: they say that they stand there, and then their pictures do not change any more. */
const at = async (seconds) => {
  await page.evaluate(() => {
    window.stands = {}
    window.listens ??= addEventListener('message', (e) => {
      const said = String(e.data?.bloodbit ?? '')
      if (!said.includes('{')) return
      const { still, seconds } = JSON.parse(said.slice(said.indexOf('{')))
      window.stands[e.source === frames[0] ? 'left' : 'right'] = still ? seconds : -1
    }) ?? true
  })
  await page.getByRole('group', { name: 'Both after so many seconds' }).getByRole('button', { name: `${seconds} s`, exact: true }).click()
  await until(async () => {
    const { left, right } = await page.evaluate(() => window.stands)
    return left === seconds && right === seconds
  }, `both stand at ${seconds} s`, 60_000)
  let was
  await until(async () => {
    const now = [await seen(page, 'On the left'), await seen(page, 'On the right')]
    const same = was && apart(was[0], now[0]) + apart(was[1], now[1]) === 0
    was = now
    if (!same) await sleep(1500)
    return same
  }, 'both stand still', 60_000)
  return was
}

await walk({
  'a version and the game stand side by side': async () => {
    ;({ studio, page } = await bring())
    ;({ id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '4.5' }], words: 'pace 4.5' }))
    await until(async () => (await studio.whole()).work.length === 0, 'the version is built', 120_000)
    await page.goto(`${studio.at}/part/stairs/${id}`)
    await page.getByRole('link', { name: 'Compare', exact: true }).click()
    await page.getByRole('region', { name: 'On the left' }).waitFor()
    await page.getByRole('cell', { name: 'pace', exact: true }).waitFor({ timeout: 60_000 })
    const row = page.getByRole('row', { name: /pace/ })
    assert.match(await row.textContent(), /2\.4.*4\.5/)
  },
  'when the program of a version comes while one looks, it begins as well': async () => {
    // A slow line: the game from before still answers for a while.
    await page.route('**/look/*/index.html*', async (route) => {
      await sleep(2000)
      await route.continue()
    })
    const kept = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3.5' }], words: 'pace 3.5' })
    const its = async () => (await studio.whole()).versions.find((v) => v.id === kept.id).page
    const first = await its()
    await page.goto(`${studio.at}/part/stairs/${kept.id}/with/game`)
    await page.getByRole('cell', { name: 'pace', exact: true }).waitFor({ timeout: 60_000 })
    const own = await until(async () => {
      const now = await its()
      return now !== first && now
    }, 'it has a program of its own', 120_000)
    await until(() => page.frames().some((frame) => frame.url().includes(`/look/${own}/`)), 'the new one is in its frame', 30_000)
    await page.getByRole('region', { name: 'On the right' }).getByText('It begins in a moment').waitFor({ state: 'detached', timeout: 45_000 })
    assert.match(await page.getByRole('row', { name: /pace/ }).textContent(), /2\.4.*3\.5/)
    await page.unroute('**/look/*/index.html*')
    await ask(studio, 'POST', `/versions/${kept.id}/out`)
    await page.goto(`${studio.at}/part/stairs/${id}/with/game`)
    await page.getByRole('cell', { name: 'pace', exact: true }).waitFor({ timeout: 60_000 })
  },
  'at the same moment the faster one is further': async () => {
    const [left, right] = await at(1)
    assert(apart(left, right) > 5, `they look the same: ${apart(left, right)}`)
    await soundFor(page, 'Two versions')
    await shoot(page, 'compare')
  },
  'the same version twice gives the same picture': async () => {
    await page.getByRole('combobox', { name: 'On the left' }).selectOption({ label: 'Version 1' })
    await until(async () => page.url().endsWith(`${id}/with/${id}`), 'the address')
    await page.getByText('The settings of both are the same.').waitFor({ timeout: 60_000 })
    const [left, right] = await at(2)
    await shoot(page, 'compare-same')
    assert.equal(apart(left, right), 0, `the same moment looks different: ${apart(left, right)}`)
  },
  'on a phone they are one above the other': async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    const [left, right] = [await page.getByRole('region', { name: 'On the left' }).boundingBox(), await page.getByRole('region', { name: 'On the right' }).boundingBox()]
    assert(right.y > left.y + left.height - 5)
    await soundFor(page, 'Two versions on a phone')
    await shoot(page, 'compare-phone')
  },
  'one that breaks a check of the game stays out, and the page says which': async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${studio.at}/part/stairs/${id}/with/game`)
    await page.getByRole('button', { name: 'Put 1 in the game' }).click()
    await page.getByRole('alert').getByText(/the ranger climbs the stairs/).waitFor({ timeout: 120_000 })
    assert.equal((await studio.whole()).versions.find((v) => v.id === id).state, 'new')
  },
  'a good one goes into the game from here': async () => {
    const good = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
    const now = async () => (await studio.whole()).versions.find((v) => v.id === good.id)
    await until(async () => (await now()).state === 'new', 'the second version is there', 120_000)
    await page.goto(`${studio.at}/part/stairs/${good.id}/with/${id}`)
    await page.getByRole('button', { name: 'Put 3 in the game' }).click()
    await until(async () => (await now()).state === 'in', 'it is in the game', 120_000)
  },
})
