// Row 2.9: a game shows only its files alone. A person presses one button, and a helper finds the mechanics in it. Later it finds more.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { engines, game, git } from './game.mjs'
import { shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { apart, ask, picture, work } from './part.mjs'

const folder = game()
git(folder, 'rm', '-q', 'game/cases.blood')
// A test of this game opens the cases that it has no more.
const tests = join(folder, 'game/game_tests.blood')
const all = readFileSync(tests, 'utf8')
writeFileSync(tests, all.slice(0, all.indexOf('test "each case for the sandbox')))
const needs = join(folder, 'game/package.blood')
writeFileSync(needs, readFileSync(needs, 'utf8').replace('        Dep { name: "sandbox", allow_ffi: true }\n', ''))
git(folder, 'add', '-A')
git(folder, 'commit', '-qm', 'Without cases')
const code = readFileSync(join(folder, 'game/game.blood'), 'utf8')

let studio
let page
let id
const whole = () => ask(studio.home, 'GET', `/projects/${id}`)
const newest = async () => (await whole()).versions[0]
const mechanics = async () => (await whole()).parts.filter((p) => p.kind === 'mechanic').map((p) => p.id)
const made = async () => {
  await until(async () => (await newest())?.state !== 'making', 'the helper is done', 300_000)
  const v = await newest()
  assert.deepEqual([v.state, v.trouble], ['new', ''])
  return v
}
/** The page says that a game begins until it stands at the case that one picked. */
const shows = async (name) => {
  await page.locator(`.stage iframe[title^="${name},"]`).waitFor()
  await until(async () => !(await page.getByText('It begins in a moment').count()), `${name} is there`, 60_000)
}
const putIn = async () => {
  await page.getByRole('button', { name: 'Put it in the game' }).click()
  await until(async () => (await newest()).state === 'in' || (await newest()).trouble, 'it goes in', 300_000)
  assert.equal((await newest()).trouble, '')
}

await walk({
  'the overview says why it shows no mechanics, and offers to find them': async () => {
    const script = join(import.meta.dirname, 'scripts/more.mjs')
    studio = await start({ env: { ENGINES: engines, WORK: work, HELPER: `node ${join(import.meta.dirname, 'own-helper.mjs')} ${script}` } })
    id = (await ask(studio.home, 'POST', '/workspaces/home/projects', { from: folder })).id
    await until(async () => (await whole()).trouble || (await whole()).page, 'the page of the game', 300_000)
    assert.deepEqual(await mechanics(), [])
    page = await visit()
    await page.goto(`${studio.home}/p/${id}`)
    await page.getByText('The studio does not know the mechanics of this game yet').waitFor()
    await soundFor(page, 'The overview of a game without mechanics')
    await shoot(page, 'more-none')
  },
  'a helper looks for them, without words of the person': async () => {
    await page.getByRole('button', { name: 'Find more parts' }).click()
    await soundFor(page, 'Find more parts')
    await shoot(page, 'more-ask')
    await page.getByRole('button', { name: 'Look for them' }).click()
    await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
    await assert.rejects(ask(studio.home, 'POST', `/projects/${id}/more`, { words: '', minutes: 5 }), /A helper looks for parts already/)
    const v = await made()
    assert.deepEqual(v.finds.map((f) => f.id), ['jump', 'climb'])
    assert.deepEqual(v.held.map((h) => h.file), ['game/game.blood'])
    assert(v.picture, 'one sees it')
    assert.deepEqual(await mechanics(), [], 'the game does not have them yet')
  },
  'one looks at each of them before it goes in': async () => {
    await page.getByRole('heading', { name: 'What it found' }).waitFor()
    await shows('Jump')
    const jump = await picture(page)
    await page.getByRole('button', { name: /Climb/ }).click()
    await shows('Climb')
    assert(apart(jump, await picture(page)) > 5, 'another place of the game')
    await soundFor(page, 'What a helper found')
    await shoot(page, 'more-found')
  },
  'then they are parts like all others, with pictures': async () => {
    await putIn()
    assert.deepEqual(await mechanics(), ['jump', 'climb'])
    assert.equal(git(folder, 'show', 'HEAD:game/game.blood'), code.trim(), 'the game is as it was')
    await until(async () => (await whole()).portraits.filter((p) => ['jump', 'climb'].includes(p.part)).length === 2, 'their pictures', 300_000)
    const p = await whole()
    assert.deepEqual(p.parts.find((one) => one.id === 'jump').owns, ['game/game.blood#JUMP', 'game/cases.blood'])
    await page.getByRole('link', { name: 'Overview', exact: true }).click()
    await page.getByRole('link', { name: /Climb/ }).first().waitFor()
    assert.equal(await page.getByText('The studio does not know the mechanics').count(), 0)
    await soundFor(page, 'The overview with what was found')
    await shoot(page, 'more')
  },
  'later it finds more, and what was there stays': async () => {
    await page.getByRole('button', { name: 'Find more parts' }).click()
    await page.getByLabel('What would you like to work on?').fill('The ranger at rest')
    await page.getByRole('button', { name: 'Look for them' }).click()
    await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
    const v = await made()
    assert.equal(v.words, 'The ranger at rest')
    assert.deepEqual(v.finds.map((f) => f.id), ['rest'])
    await putIn()
    assert.deepEqual((await mechanics()).sort(), ['climb', 'jump', 'rest'])
  },
})
