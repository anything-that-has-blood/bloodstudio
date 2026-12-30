// Row 1.13: a game without a file cases.blood has no parts that can be seen alone. Then one sees the game itself, and nobody waits for pictures that cannot come.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { engines, game, git } from './game.mjs'
import { shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { ask, frameOf, work } from './part.mjs'

const folder = game()
git(folder, 'rm', '-q', 'game/cases.blood')
mkdirSync(join(folder, 'assets'), { recursive: true })
writeFileSync(join(folder, 'assets/evening.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))
git(folder, 'add', '-A')
git(folder, 'commit', '-qm', 'Without cases')
let studio
let id
const whole = () => ask(studio.home, 'GET', `/projects/${id}`)

await walk({
  'it is ready as soon as it is built': async () => {
    studio = await start({ env: { ENGINES: engines, WORK: work } })
    id = (await ask(studio.home, 'POST', '/workspaces/home/projects', { from: folder })).id
    await until(async () => (await whole()).trouble || (await whole()).page, 'the page of the game', 300_000)
    await until(async () => !(await whole()).work.some((w) => w.kind === 'look'), 'nobody takes pictures', 10_000)
    const p = await whole()
    assert.equal(p.trouble, '')
    assert(p.parts.some((part) => part.name === 'Evening'), 'the picture is a part')
  },
  'the page of a part shows the game': async () => {
    const page = await visit()
    const part = (await whole()).parts.find((one) => one.name === 'Evening')
    await page.goto(`${studio.home}/p/${id}/part/${part.id}`)
    await page.locator('.stage iframe').waitFor()
    await until(async () => frameOf(page)?.evaluate(() => globalThis.turns > 0), 'the game runs', 60_000)
    assert.equal(await page.getByText('It begins in a moment').count(), 0)
    await soundFor(page, 'A part of a game without cases')
    await shoot(page, 'plain')
  },
})
