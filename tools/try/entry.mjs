// Row 1.1: the first screen says what to do. It lists the games of this computer, and one click opens one.
import assert from 'node:assert/strict'
import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { engines, game } from './game.mjs'
import { folder, shoot, soundFor, start, visit, walk } from './kit.mjs'
import { work } from './part.mjs'

const made = game()
const home = folder('games')
const embers = join(home, 'things/three-embers')
mkdirSync(dirname(embers), { recursive: true })
renameSync(made, embers)
for (const name of ['many/old-boat', '.kept/hidden', 'node_modules/one']) {
  mkdirSync(join(home, name, 'bloodbit'), { recursive: true })
  writeFileSync(join(home, name, 'workspace.blood'), 'Workspace {\n    members: ["game", "bloodbit/packages/*"]\n}\n')
}
mkdirSync(join(home, 'no-game/bloodbit'), { recursive: true })
let studio
let page

await walk({
  'the first screen asks one question and shows what comes after it': async () => {
    studio = await start({ env: { ENGINES: engines, WORK: work, LOOK_IN: home } })
    page = await visit()
    await page.goto(studio.home)
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    assert.deepEqual(await page.locator('.way strong').allInnerTexts(), ['Open a game', 'Pick a part of it', 'Say what should be different'])
  },
  'it lists the games on this computer, and nothing else': async () => {
    const list = page.getByRole('list', { name: 'On this computer' })
    await list.getByRole('button').first().waitFor()
    assert.deepEqual(await list.locator('strong').allInnerTexts(), ['Old boat', 'Three embers'])
    await shoot(page, 'entry')
    await soundFor(page, 'The first screen')
    const phone = await visit({ width: 390, height: 844, dark: false })
    await phone.goto(studio.home)
    await phone.getByRole('button', { name: 'Open Three embers' }).waitFor()
    await soundFor(phone, 'The first screen on a phone')
    await shoot(phone, 'entry-phone')
  },
  'one click opens one, and its page says what to do next': async () => {
    await page.getByRole('button', { name: 'Open Three embers' }).click()
    await page.getByRole('heading', { name: 'Three Embers' }).waitFor()
    await page.getByText('Pick a part to work on').waitFor()
    await page.getByRole('heading', { name: 'Mechanics' }).waitFor()
    await page.waitForFunction(() => document.querySelectorAll('img.portrait').length === 6, undefined, { timeout: 300_000 })
    await shoot(page, 'entry-opened')
  },
  'afterwards the games are there with a picture, and another one is a click away': async () => {
    await page.goto(studio.home)
    const card = page.getByRole('link', { name: /Three Embers/ })
    await card.getByText('5 mechanics, 1 model').waitFor()
    assert.equal(await card.locator('img').evaluate((el) => el.naturalWidth > 0), true)
    await soundFor(page, 'Projects')
    await shoot(page, 'entry-projects')
    await page.getByRole('link', { name: 'Open another game' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    await page.getByText('Old boat').waitFor()
    assert.deepEqual(await page.getByRole('list', { name: 'On this computer' }).locator('strong').allInnerTexts(), ['Old boat'])
  },
  'when no game is there, it says where it looked': async () => {
    const empty = folder('nothing')
    const other = await start({ env: { WORK: work, LOOK_IN: empty } })
    await page.goto(other.home)
    await page.getByText(`There is no game made with bloodbit in ${empty}.`).waitFor()
  },
})
