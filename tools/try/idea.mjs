// Rows 2.4 and 2.5: what the game is and how it looks is written down once, and each helper reads it. What is not for now waits on a list.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { bring } from './part.mjs'

let studio
let page
let folder

await walk({
  'a person writes down what the game is': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/idea.mjs') }))
    await page.goto(studio.at)
    await page.getByRole('link', { name: 'Idea', exact: true }).click()
    assert(await page.getByRole('button', { name: 'Save' }).isDisabled())
    await page.getByLabel('What the game is').fill('A ranger brings light back to a dark valley.')
    await page.getByLabel('How it looks and sounds').fill('Warm wood and moss. Never grey.')
    await page.getByRole('button', { name: 'Save' }).click()
    await until(async () => (await studio.whole()).idea && (await studio.whole()).work.length === 0, 'it is written down', 90_000)
    assert.match(readFileSync(join(folder, 'docs/idea.md'), 'utf8'), /light back/)
    assert.equal(git(folder, 'log', '-1', '--format=%s'), 'Say what the game is, and how it looks')
    assert.equal(git(folder, 'status', '--short'), '')
    await soundFor(page, 'Idea')
    await shoot(page, 'idea')
    await page.reload()
    await until(async () => (await page.getByLabel('How it looks and sounds').inputValue()).includes('Never grey'), 'it is still there')
  },
  'a helper reads the idea before it begins': async () => {
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').fill('A little higher.')
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    await until(async () => (await studio.whole()).versions[0]?.state === 'new', 'it is done', 90_000)
    const [v] = (await studio.whole()).versions
    assert.deepEqual([v.trouble, v.told], ['', 'I read what the game is.'])
  },
})
