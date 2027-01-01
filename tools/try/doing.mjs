// Row 1.14: whoever waits sees what the studio does, for how long and with what words, can stop it, and finds the same in the log.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { engines, game, git } from './game.mjs'
import { folder, shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { ask } from './part.mjs'

const at = game()
/** Nothing is built here yet, so the first build takes long enough to look at it. */
const fresh = folder('fresh')
const STOPPED = 'This was stopped, and nothing has changed.'
let studio
let page
let id
const whole = () => ask(studio.home, 'GET', `/projects/${id}`)
const builds = () => {
  try {
    return execFileSync('pgrep', ['-f', `${fresh}/projects/.*web --try`], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}
const building = () => page.locator('.now').filter({ hasText: 'Building the game' })

await walk({
  'the first build says its step, its time and the most that it may take': async () => {
    studio = await start({ env: { ENGINES: engines, WORK: fresh, XDG_CACHE_HOME: folder('cache') } })
    page = await visit()
    id = (await ask(studio.home, 'POST', '/workspaces/home/projects', { from: at })).id
    await page.goto(`${studio.home}/p/${id}`)
    await building().getByText(/for \d+:\d\d, at most 15 minutes/).waitFor({ timeout: 120_000 })
    await until(() => builds() !== '', 'the build runs')
  },
  'the words of the build are there for whoever wants them': async () => {
    await page.getByRole('button', { name: 'Show details' }).click()
    const words = page.getByRole('region', { name: 'Details' })
    await until(async () => /\w+\.\w+/.test((await words.innerText()).replace('This step has said nothing so far.', '').replace('Loading', '')), 'the build says something', 60_000)
    await soundFor(page, 'A build with its details')
    await shoot(page, 'doing-details')
  },
  'it stops at once, says so, and can begin again': async () => {
    const since = Date.now()
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await page.getByRole('alert').getByText(STOPPED).waitFor()
    await until(() => builds() === '', 'the build ends', 6000)
    assert.deepEqual((await whole()).work.filter((w) => w.kind === 'warm'), [], 'it builds something else instead')
    assert(Date.now() - since < 8000, `it took ${Date.now() - since} ms`)
    await shoot(page, 'doing-stopped')
    await page.getByRole('button', { name: 'Try again' }).click()
    await building().waitFor({ timeout: 60_000 })
    await until(async () => (await whole()).page, 'the game is built', 300_000)
    assert.equal((await whole()).trouble, '')
  },
  'what waits says so': async () => {
    const way = `**/api/projects/${id}`
    await page.route(way, async (route) => {
      const now = await (await route.fetch()).json()
      const work = [{ id: 'one', kind: 'look', about: '', state: 'waiting', at: now.now - 65_000, began: 0, step: '', step_at: 0, step_until: 0, computer: '' }]
      await route.fulfill({ json: { ...now, work } })
    })
    await page.goto(`${studio.home}/p/${id}`)
    await page.locator('.now').getByText(/Waits for its turn, for 1:0\d/).waitFor()
    await page.unroute(way)
  },
  'after a build that fails its words are still there': async () => {
    await until(async () => (await whole()).work.length === 0, 'all is done', 300_000)
    const file = join(at, 'game/game.blood')
    const good = readFileSync(file, 'utf8')
    assert.match(good, /WALK: f32 = [\d.]+/)
    writeFileSync(file, good.replace(/WALK: f32 = [\d.]+/, 'WALK: f32 = "no number"'))
    git(at, 'commit', '-qam', 'This does not build')
    await page.goto(`${studio.home}/p/${id}`)
    await ask(studio.home, 'POST', `/projects/${id}/again`)
    const alert = page.getByRole('alert').filter({ hasText: 'This does not build' })
    await alert.waitFor({ timeout: 120_000 })
    await alert.getByRole('button', { name: 'Show details' }).click()
    await alert.getByRole('region', { name: 'Details' }).getByText(/rejected/).first().waitFor()
    await soundFor(page, 'A build that failed')
    await shoot(page, 'doing-failed')
    writeFileSync(file, good)
    git(at, 'commit', '-qam', 'It builds again')
    await ask(studio.home, 'POST', `/projects/${id}/again`)
    await until(async () => !(await whole()).trouble && (await whole()).work.length === 0, 'it is well again', 300_000)
  },
  'a version whose checks somebody stops stays out of the game': async () => {
    const head = git(at, 'rev-parse', 'HEAD')
    const made = await ask(studio.home, 'POST', `/projects/${id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
    const version = async () => (await whole()).versions.find((v) => v.id === made.id)
    await until(async () => (await version()).ready, 'the numbers are in the files', 60_000)
    await until(async () => (await whole()).work.length === 0, 'its picture is there', 120_000)
    await ask(studio.home, 'POST', `/versions/${made.id}/put`)
    await page.goto(`${studio.home}/p/${id}`)
    await page.locator('.now').filter({ hasText: 'Running the checks of the game' }).waitFor({ timeout: 60_000 })
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await until(async () => (await version()).state === 'new', 'it is out again', 10_000)
    assert.equal((await version()).trouble, STOPPED)
    assert.equal(git(at, 'rev-parse', 'HEAD'), head)
  },
  'the log has each job with its end': async () => {
    assert.match(studio.said(), /job \w+ \(look\) of project \w+ began on this computer/)
    assert.match(studio.said(), /job \w+ \(look\) of project \w+ ended after \d+ s\b/)
    assert.match(studio.said(), /job \w+ \(look\) of project \w+ failed after \d+ s: This does not build/)
    assert.match(studio.said(), /job \w+ \(put\) of project \w+ failed after \d+ s: This was stopped/)
  },
})
