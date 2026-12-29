// Row 1.4: a person asks for a change, and sees a picture of each step.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { apart, bring, colours } from './part.mjs'

let studio
let page
let folder
let version

await walk({
  'a person asks in their own words': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/steps.mjs') }))
    await page.goto(`${studio.at}/part/jump`)
    const send = page.getByRole('button', { name: 'Ask', exact: true })
    await page.getByLabel('What should be different?').waitFor()
    assert(await send.isDisabled(), 'one can ask for nothing')
    await page.getByLabel('What should be different?').fill('It should jump higher. It feels heavy.')
    await page.getByLabel('How long it may take').selectOption('10')
    await send.click()
    await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
    await page.getByText('It should jump higher. It feels heavy.').first().waitFor()
    await page.getByText(/^0:\d\d of 10 minutes$/).waitFor()
    await soundFor(page, 'Being made')
    await shoot(page, 'ask-begin')
  },
  'each step gets a picture, and one that does not build says so': async () => {
    const film = page.locator('.film li')
    await until(async () => (await film.count()) >= 1, 'the first step', 90_000)
    await until(async () => (await film.count()) >= 2, 'the second step', 60_000)
    await page.getByText('Does not build yet').waitFor()
    await shoot(page, 'ask-steps')
  },
  'in the end it is a version that waits for a decision': async () => {
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 90_000 })
    await page.getByText('The ranger jumps twice as high as before.').first().waitFor()
    version = (await studio.whole()).versions[0]
    assert.equal(version.steps.length, 3)
    assert.equal(version.trouble, '')
    const [one, , three] = version.steps
    assert.equal(version.steps[1].picture, '')
    assert(one.picture && three.picture)
    await colours(page, one.picture).then(async (a) => assert(a.length && apart(a, a) === 0))
    await page.getByRole('navigation').getByRole('img', { name: 'a version waits for you' }).waitFor()
    await soundFor(page, 'A version from a helper')
    await shoot(page, 'ask-done')
  },
  'the code has exactly this change': async () => {
    const files = git(folder, 'diff', '--stat', 'HEAD', `refs/studio/${version.id}`)
    assert.match(files, /game\/game\.blood \| 2 \+-/)
    assert.match(files, /1 file changed/)
    assert.match(git(folder, 'show', `refs/studio/${version.id}:game/game.blood`), /const JUMP: f32 = 2\.5/)
    assert.equal(git(folder, 'status', '--short'), '', 'the folder of the person stays as it was')
  },
  'its idea is kept and not built': async () => {
    assert.equal((await studio.whole()).ideas[0].words, 'The blocks could sink a little when the ranger lands.')
  },
  'the list of what is made has it': async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Being made' }).click()
    await page.getByRole('heading', { name: 'They wait for you' }).waitFor()
    await page.getByRole('link', { name: /It should jump higher/ }).waitFor()
    await soundFor(page, 'The list of what is made')
    await shoot(page, 'ask-list')
  },
})
