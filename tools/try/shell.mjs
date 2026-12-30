// Row 0.1: one command starts the studio, and the page has the shell of the design.
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { forgive, folder, shoot, soundFor, start, until, visit, walk } from './kit.mjs'

const data = `${folder('home')}/kept/studio`
let studio
let page

await walk({
  'one command starts it, with a folder that is closed to others': async () => {
    studio = await start({ data })
    assert.match(studio.said(), /Open http:\/\/localhost:/)
    if (studio.data) assert.equal(statSync(data).mode & 0o777, 0o700)
  },
  'the page opens with its menu, and asks which game': async () => {
    page = await visit()
    await page.goto(studio.home)
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    assert.equal(await page.title(), 'Open a game – bloodstudio')
    const height = await page.locator('.left a').first().evaluate((el) => el.getBoundingClientRect().height)
    assert.equal(height, 28)
    await soundFor(page, 'The first screen')
    await shoot(page, 'shell-dark')
  },
  'the runner is there': async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click()
    await page.getByText('It is there and waits for work').waitFor()
    await soundFor(page, 'Settings')
    await shoot(page, 'shell-settings')
  },
  'light and dark can be chosen, and stay': async () => {
    await page.getByRole('button', { name: 'Light' }).click()
    await soundFor(page, 'Settings in light')
    await page.reload()
    await page.getByText('It is there and waits for work').waitFor()
    assert.equal(await page.getByRole('button', { name: 'Light' }).getAttribute('aria-pressed'), 'true')
    await shoot(page, 'shell-light')
    await page.goBack()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
  },
  'an address that does not exist says so': async () => {
    await page.goto(`${studio.home}/nothing/here`)
    await page.getByText('There is nothing here.').waitFor()
    await page.getByRole('link', { name: 'Go to your projects' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
  },
  'on a phone everything has its place': async () => {
    const phone = await visit({ width: 390, height: 844 })
    await phone.goto(`${studio.home}/settings`)
    await phone.getByText('It is there and waits for work').waitFor()
    await soundFor(phone, 'Settings on a phone')
    await shoot(phone, 'shell-phone')
  },
  'other websites get nothing': async () => {
    const evil = await fetch(`${studio.home}/api/workspaces/home/projects`, { method: 'POST', headers: { origin: 'https://evil.test', 'content-type': 'application/json' }, body: '{}' })
    assert.equal(evil.status, 403)
    assert.equal((await fetch(`${studio.home}/internal/claim`, { method: 'POST', body: '{"kinds":[]}' })).status, 404)
    assert.equal((await fetch(`${studio.home}/../../etc/passwd`)).headers.get('content-type')?.split(';')[0], 'text/html')
  },
  'a second one in the same folder says why it does not start': async () => {
    if (!studio.data) return
    await assert.rejects(start({ data }), /another server.*works in the folder/s)
  },
  'when it is killed, its parts end too, and the next one starts': async () => {
    if (!studio.data) return
    await studio.stop('SIGKILL')
    await until(async () => !(await fetch(`${studio.home}/health`).catch(() => undefined)), 'the server goes on')
    studio = await start({ data, port: studio.port })
    await page.goto(studio.home)
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    forgive('Failed to fetch')
    // The page before may have asked just when the server was gone.
    forgive('ERR_CONNECTION_REFUSED')
  },
})
