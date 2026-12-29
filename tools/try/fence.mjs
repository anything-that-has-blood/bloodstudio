// Row 1.6: what a helper changes without being asked is held back. The person lets it in, or not.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { bring } from './part.mjs'

let studio
let page
let folder
const made = (id, file) => git(folder, 'show', `refs/studio/${id}:${file}`)
const newest = async () => (await studio.whole()).versions[0]
const begin = async () => {
  await page.goto(`${studio.at}/part/jump/game`)
  await page.getByLabel('What should be different?').fill('Higher.')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByText(/It began to change LIMIT in game\/game\.blood/).waitFor({ timeout: 90_000 })
}

await walk({
  'more than the part is held back, and the person sees it': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/greedy.mjs') }))
    await begin()
    const held = page.getByRole('region', { name: 'Held back' })
    for (const file of ['README.md', 'game/game_tests.blood', 'notes.txt']) await held.getByText(file).waitFor()
    await soundFor(page, 'Held back')
    await shoot(page, 'fence-held')
    const v = await newest()
    assert.equal(v.held.length, 4, 'the same thing twice is one question')
    assert.match(made(v.id, 'game/game.blood'), /JUMP: f32 = 1\.5/)
    assert.match(made(v.id, 'game/game.blood'), /LIMIT: f32 = 175\.0/)
  },
  'let in while the helper works, it is there at once': async () => {
    const row = page.getByRole('region', { name: 'Held back' }).locator('.row', { hasText: 'LIMIT' }).first()
    await row.getByRole('button', { name: 'Allow it' }).click()
    await page.getByText('Thank you, the time limit is 500 s now.').first().waitFor({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 60_000 })
    const v = await newest()
    assert.match(made(v.id, 'game/game.blood'), /LIMIT: f32 = 500\.0/)
    assert.doesNotMatch(made(v.id, 'README.md'), /All new/)
  },
  'kept out, it stays out, and the helper goes on with its task': async () => {
    const page2 = page.getByRole('region', { name: 'Held back' })
    await page2.locator('.row', { hasText: 'README.md' }).first().getByRole('button', { name: 'Keep it out' }).click()
    await page2.getByText('README.md').waitFor({ state: 'detached' })
    await page2.getByRole('button', { name: '2 changes were decided' }).click()
    await page2.getByText(/Kept out: the file in README\.md/).waitFor()
  },
  'let in afterwards, it becomes a part of the version': async () => {
    const before = await newest()
    const row = page.getByRole('region', { name: 'Held back' }).locator('.row', { hasText: 'notes.txt' }).first()
    await row.getByRole('button', { name: 'Allow it' }).click()
    await until(async () => (await studio.whole()).work.length === 0, 'the change comes back', 60_000)
    assert.equal((await newest()).trouble, '')
    assert.equal(made(before.id, 'notes.txt'), 'Mine.')
    assert.match(made(before.id, 'game/game.blood'), /LIMIT: f32 = 500\.0/)
    await shoot(page, 'fence-after')
  },
  'the folder of the person never had any of it': async () => {
    assert.equal(git(folder, 'status', '--short'), '')
    assert.equal(git(folder, 'log', '--oneline').split('\n').length, 1)
  },
})
