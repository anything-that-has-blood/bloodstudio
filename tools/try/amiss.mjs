// What a person needs when something goes wrong, or goes on while they look elsewhere: each time the page says what it is, and what one can do.
import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { falseHelper, forgive, shoot, sleep, soundFor, start, until, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

const file = 'game/game.blood'
const helper = falseHelper({
  'Work without a login': [{ crash: 1, error: 'Not logged in · Please run /login' }],
  'jump far too low': [{ edit: file, from: 'const JUMP: f32 = 1.25', to: 'const JUMP: f32 = 0.1' }, { say: 'The ranger jumps 0.1 m high.' }],
  'Mend what goes wrong': [{ edit: file, from: 'const JUMP: f32 = 0.1', to: 'const JUMP: f32 = 1.5' }, { say: 'The ranger jumps 1.5 m high.' }],
})
let studio
let page
const field = () => page.getByLabel('What should be different?')
const send = () => page.getByRole('button', { name: 'Ask', exact: true }).click()
const versions = async () => (await studio.whole()).versions
const quiet = () => until(async () => (await studio.whole()).work.length === 0, 'the work is done', 120_000)

await walk({
  'a wrong folder offers another game, and nothing that needs one': async () => {
    ;({ studio, page } = await bring({ env: { PATH: `${dirname(helper)}:${process.env.PATH}` } }))
    await page.goto(`${studio.home}/open`)
    await page.getByLabel('Folder or address').fill('/no/such/folder')
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByText('There is no folder /no/such/folder on this computer.').waitFor()
    await page.getByText('It could not be opened').waitFor()
    assert.equal(await page.getByRole('button', { name: 'New part' }).count(), 0)
    assert.equal(await page.getByRole('link', { name: 'Play', exact: true }).count(), 0)
    await soundFor(page, 'A wrong folder')
    await shoot(page, 'amiss-folder')
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Take it off the list' }).click()
    await page.getByRole('link', { name: 'Open another game' }).waitFor()
  },
  'the first build says that later ones are quick': async () => {
    const at = `**/api/projects/${studio.id}`
    await page.route(at, async (route) => {
      const whole = await (await route.fetch()).json()
      await route.fulfill({ json: { ...whole, page: '', portraits: [], work: [{ id: 'one', kind: 'look', about: '', state: 'running', at: whole.now, began: whole.now, step: '', step_at: 0, step_until: 0, computer: '' }] } })
    })
    await page.goto(studio.at)
    await page.getByText('The game is built for the first time').waitFor()
    await page.unroute(at)
  },
  'without a login it says where to sign in, and the same wish can be sent again from there': async () => {
    await page.goto(`${studio.at}/part/jump`)
    await field().fill('Work without a login')
    await send()
    const why = page.getByRole('alert').filter({ hasText: 'Not logged in' })
    await why.getByText('Open a terminal on this computer, start claude there and sign in.').waitFor({ timeout: 60_000 })
    await soundFor(page, 'A helper without a login')
    await shoot(page, 'amiss-login')
    await why.getByRole('button', { name: 'Ask for the same again' }).click()
    assert.equal(await field().inputValue(), 'Work without a login')
    await field().fill('It should jump far too low')
    await send()
    await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
  },
  'whoever does something else meanwhile hears that it is ready, and gets there with one click': async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Carry' }).click()
    await page.getByRole('status').getByText('Jump, version 2, is ready.').waitFor({ timeout: 90_000 })
    await shoot(page, 'amiss-ready')
    await page.getByRole('button', { name: 'Look at it' }).click()
    await page.getByText('Mechanic, version 2, new').waitFor()
  },
  'when the game does not hold with it, a helper can mend it': async () => {
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    const why = page.getByRole('alert').filter({ hasText: 'The game has its own checks' })
    await why.getByRole('button', { name: 'Ask a helper to mend it' }).click({ timeout: 120_000 })
    assert.match(await field().inputValue(), /^It should jump far too low\nMend what goes wrong with it: .*somebody who knows the way wins/)
    await soundFor(page, 'A version that breaks the game')
    await shoot(page, 'amiss-mend')
    await send()
    await page.getByText('Mechanic, version 3, new').waitFor({ timeout: 90_000 })
  },
  'it says that a version is in the game': async () => {
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await page.getByRole('status').getByText('Jump, version 3, is in the game.').waitFor({ timeout: 120_000 })
    await quiet()
  },
  'the list of what waits has the numbers of sliders too, also while they go in': async () => {
    const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
    await quiet()
    await page.goto(`${studio.at}/made`)
    const place = (name) => page.locator('section', { has: page.getByRole('heading', { name, exact: true }) }).getByRole('link', { name: /Stairs.*pace 3.*From the sliders/ })
    await place('They wait for you').waitFor()
    // The wish of the mended one is longer than the window. The name of its part stays whole all the same.
    const name = page.locator('.lines strong', { hasText: 'Jump' }).last()
    assert(await name.evaluate((el) => el.scrollWidth <= el.clientWidth), 'the name of the part is cut')
    await shoot(page, 'amiss-list')
    await ask(studio, 'POST', `/versions/${id}/put`)
    await place('Now').waitFor()
    await until(async () => (await versions()).find((v) => v.id === id).state === 'in', 'it goes in', 120_000)
    await quiet()
  },
  'two versions beside each other are equally large, however long the words are': async () => {
    const words = 'pace 2, and a great many more words than there is room for below a game'
    const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '2' }], words })
    await quiet()
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(`${studio.at}/part/stairs/${id}/with/game`)
    await page.getByRole('button', { name: /^Put \d in the game$/ }).waitFor()
    const [left, right] = await page.locator('.stage').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width))
    assert.equal(left, right)
    await shoot(page, 'amiss-two')
  },
  'when the studio ends each page says so, and goes on when it is back': async () => {
    await page.goto(studio.at)
    await page.getByText('Pick a part to work on').waitFor()
    await studio.stop('SIGKILL')
    const gone = page.getByRole('alert').getByText('There is no connection to the studio. Start it again where you started it.')
    await gone.waitFor({ timeout: 5000 })
    await soundFor(page, 'A studio that ended')
    await shoot(page, 'amiss-gone')
    await start({ data: studio.data, port: studio.port, env: studio.env })
    await gone.waitFor({ state: 'detached', timeout: 15_000 })
    forgive('Failed to')
    forgive('ERR_')
  },
  'a page whose game somebody took off the list says so, and asks no more': async () => {
    await page.goto(studio.at)
    await page.getByText('Pick a part to work on').waitFor()
    await quiet()
    await ask(studio, 'DELETE', `/projects/${studio.id}`)
    await page.getByRole('alert').getByText('This game is not in your list any more.').waitFor()
    await shoot(page, 'amiss-off')
    await sleep(1000)
    const asked = []
    page.on('request', (one) => one.url().includes(studio.id) && asked.push(one.url()))
    await sleep(8000)
    assert.deepEqual(asked, [])
    forgive('404')
  },
})
