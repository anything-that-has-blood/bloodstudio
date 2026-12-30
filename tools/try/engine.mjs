// Row 1.1: a game whose engine is too old says so where one looks, and one button brings it a newer one.
import assert from 'node:assert/strict'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENGINE, engines, game, git } from './game.mjs'
import { shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { ask, work } from './part.mjs'

/** A commit of bloodbit from before `tools/bit web --try`. */
const OLD = '3a4e20c5278b3ebc61c0d09c4d563516061bc558'
const folder = game()
git(folder, 'update-index', '--cacheinfo', `160000,${OLD},bloodbit`)
// Large games keep their packages in a folder, so that the name of a package is not its place.
mkdirSync(join(folder, 'src'))
git(folder, 'mv', 'game', 'src/game')
const members = join(folder, 'workspace.blood')
writeFileSync(members, readFileSync(members, 'utf8').replace('"game"', '"src/*"'))
// A large game has checks that take longer than the half minute that Blood gives them by itself.
appendFileSync(join(folder, 'src/game/game_tests.blood'), '\ntest "a long one" { provide { std.sys.Host } { std.sys.Clock.sleep(std.time.millis(35_000)) } }\n')
git(folder, 'add', 'src', 'workspace.blood')
git(folder, 'commit', '-qm', 'An older engine')
let page
let studio
let id

await walk({
  'a part of a game with an old engine says why there is no picture': async () => {
    studio = await start({ env: { ENGINES: engines, WORK: work } })
    id = (await ask(studio.home, 'POST', '/workspaces/home/projects', { from: folder })).id
    await until(async () => (await ask(studio.home, 'GET', `/projects/${id}`)).trouble, 'the trouble', 200_000)
    page = await visit()
    await page.goto(`${studio.home}/p/${id}/part/jump`)
    await page.getByRole('alert').getByText('The engine of this game is older than the studio needs').waitFor()
    await soundFor(page, 'A game with an old engine')
    await shoot(page, 'engine-old')
  },
  'one button brings a newer one, and the part is there': async () => {
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Bring the engine up to date' }).click()
    await page.getByText('Trying the game with a newer engine').waitFor()
    await page.locator('.stage iframe').waitFor({ timeout: 400_000 })
    assert.equal(await page.getByRole('alert').count(), 0)
    await shoot(page, 'engine-new')
  },
  'the game has it in its history, and nothing else changed': async () => {
    assert.equal(git(folder, 'rev-parse', 'HEAD:bloodbit'), ENGINE)
    assert.equal(git(folder, 'diff', '--name-only', 'HEAD^', 'HEAD'), 'bloodbit')
    assert.equal(git(folder, 'log', '-1', '--format=%s'), 'Bring the engine up to date')
  },
})
