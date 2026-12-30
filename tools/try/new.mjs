// Row 2.2: a person says what the game lacks, and gets it as a version of a new part.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { forgive, shoot, soundFor, until, walk } from './kit.mjs'
import { bring } from './part.mjs'

let studio
let page
const newest = async () => (await studio.whole()).versions[0]

await walk({
  'a part is found by its name': async () => {
    ;({ studio, page } = await bring({ script: join(import.meta.dirname, 'scripts/new.mjs') }))
    await page.goto(studio.at)
    await page.getByLabel('Find a part').fill('stair')
    await until(async () => (await page.locator('.cards li').count()) === 1, 'only the stairs')
    await page.getByLabel('Find a part').fill('')
    await soundFor(page, 'Overview')
    await shoot(page, 'overview')
  },
  'a name that is taken is refused with words': async () => {
    await page.getByRole('button', { name: 'New part' }).click()
    await page.getByLabel('Name').fill('Jump')
    await page.getByLabel('What should it be?').fill('In the air one can jump a second time.')
    await page.getByRole('button', { name: 'Make it' }).click()
    await page.getByRole('alert').getByText('There is a part with this name already.').waitFor()
    forgive('422')
  },
  'a helper builds the new one': async () => {
    await page.getByLabel('Name').fill('Double jump')
    await soundFor(page, 'A new part')
    await shoot(page, 'new-ask')
    await page.getByRole('button', { name: 'Make it' }).click()
    await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
    await until(async () => (await newest()).state !== 'making', 'it is done', 120_000)
    const v = await newest()
    assert.deepEqual([v.state, v.trouble, v.held], ['new', '', []])
    assert(v.picture, 'one sees it')
    assert.equal(v.told, 'One can jump a second time in the air.')
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor()
    await until(async () => !(await page.getByText('It begins in a moment').count()), 'it plays', 60_000)
    assert.equal(await page.getByRole('link', { name: /In the game/ }).count(), 0, 'the game does not have it yet')
    await soundFor(page, 'A part that is not in the game yet')
    await shoot(page, 'new')
  },
  'on the overview it says that the game does not have it yet': async () => {
    await page.getByRole('link', { name: 'Overview' }).click()
    await page.getByText('Not in the game yet').waitFor()
  },
  'then it is a part of the game like the others': async () => {
    await page.getByRole('link', { name: /Double jump/ }).last().click()
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await newest()).state === 'in' || (await newest()).trouble, 'it goes in', 120_000)
    const whole = await studio.whole()
    assert.deepEqual([whole.versions[0].trouble, whole.drafts], ['', []])
    assert.equal(whole.parts.filter((p) => p.id === 'double-jump').length, 1)
    await page.getByText('Mechanic, as it is in the game').waitFor()
  },
})
