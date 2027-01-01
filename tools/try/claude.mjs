// Row 1.9: the real Claude Code of this computer, with the login of whoever starts this. By hand only: it uses that account, some minutes of work.
//
//   sh tools/build.sh && (cd tools/try && npm ci) && node tools/try/claude.mjs
//
// With --pretend the false helper does the work. That tries this walk, and proves nothing about Claude Code.
import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { git } from './game.mjs'
import { falseHelper, shoot, until, walk } from './kit.mjs'
import { bring } from './part.mjs'

const pretend = process.argv.includes('--pretend')
const script = [
  { say: 'I look at the jump first.' },
  { edit: 'game/game.blood', from: 'const JUMP: f32 = 1.25', to: 'const JUMP: f32 = 1.5' },
  { run: 'sh .studio/studio look' },
  { say: 'The ranger jumps 1.5 m high now.' },
]
/** The ranger cannot climb the stairs any more, which the game checks. It hears of it and mends it. */
const careless = [
  { edit: 'game/game.blood', from: 'const JUMP: f32 = 1.5', to: 'const JUMP: f32 = 0.05' },
  { say: 'It is lower.' },
]
const mends = [
  { edit: 'game/game.blood', from: 'const JUMP: f32 = 0.05', to: 'const JUMP: f32 = 1.4' },
  { say: 'It is a little lower, and the stairs still work.' },
]
const stranger = [{ crash: 1, error: 'Not logged in. Please run /login' }]
const env = pretend ? { PATH: `${dirname(falseHelper({ 'jump 1.5 m': script, 'A little lower': careless, 'does not pass': mends, 'do not pass': mends, 'Work without a login': stranger }))}:${process.env.PATH}` } : {}
const MOST = 12 * 60_000
let studio
let page
let folder
let version
const newest = async () => (await studio.whole()).versions[0]

/** What only the false one can do when it is asked to. */
const onlyPretend = (steps) => (pretend ? steps : {})

await walk({
  'the studio finds Claude Code by itself': async () => {
    ;({ studio, page, folder } = await bring({ env }))
    await page.goto(`${studio.home}/settings`)
    const one = page.getByRole('button', { name: 'Claude Code', exact: true })
    await one.waitFor()
    if ((await one.getAttribute('aria-pressed')) !== 'true') await one.click()
  },
  'it changes one mechanic, and one sees its steps': async () => {
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').fill('The ranger should jump 1.5 m high. Look at the result once, and then you are done.')
    await page.getByLabel('How long it may take').selectOption('10')
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
    await until(async () => (await newest()).steps.some((s) => s.picture), 'the first picture', MOST)
    await shoot(page, 'claude-step')
    await until(async () => (await newest()).state !== 'making', 'it is done', MOST)
    version = await newest()
    console.log(`It took ${Math.round((version.ended - version.begun) / 1000)} s and ${version.steps.length} steps, and says that it cost $${version.cost.toFixed(2)}. Its last words: ${version.told}`)
    assert.deepEqual([version.state, version.trouble], ['new', ''])
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor()
    await shoot(page, 'claude')
  },
  'it stayed on its task': async () => {
    const files = git(folder, 'diff', '--name-only', 'HEAD', `refs/studio/${version.id}`).split('\n')
    // The studio asks for a slider for each number that the person may want to change. The sliders are in cases.blood, which belongs to this part.
    assert(files.includes('game/game.blood') && files.every((file) => ['game/game.blood', 'game/cases.blood'].includes(file)), `it changed ${files.join(', ')}`)
    assert.match(git(folder, 'show', `refs/studio/${version.id}:game/game.blood`), /const JUMP: f32 = 1\.5\b/)
    assert.equal(git(folder, 'status', '--short'), '')
  },
  'the person puts it in the game': async () => {
    const before = Number(git(folder, 'rev-list', '--count', 'HEAD'))
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await newest()).state === 'in' || (await newest()).trouble, 'it goes in', 240_000)
    const { state, trouble } = await newest()
    assert.deepEqual([state, trouble], ['in', ''])
    assert.equal(Number(git(folder, 'rev-list', '--count', 'HEAD')), before + 1)
  },
  ...onlyPretend({
    'a helper hears that the game does not hold, and mends it before the person sees it': async () => {
      await page.goto(`${studio.at}/part/jump`)
      await page.getByLabel('What should be different?').fill('A little lower')
      await page.getByRole('button', { name: 'Ask', exact: true }).click()
      await until(async () => (await newest()).words === 'A little lower' && (await newest()).state !== 'making', 'it is done', 200_000)
      const { id, state, trouble, told } = await newest()
      assert.deepEqual([state, trouble, told], ['new', '', 'It is a little lower, and the stairs still work.'])
      assert.match(git(folder, 'show', `refs/studio/${id}:game/game.blood`), /const JUMP: f32 = 1\.4\b/)
    },
    'when it cannot work, the person reads why in its own words': async () => {
      await page.goto(`${studio.at}/part/stairs`)
      await page.getByLabel('What should be different?').fill('Work without a login')
      await page.getByRole('button', { name: 'Ask', exact: true }).click()
      await page.getByRole('alert').getByText('The helper ended with an error: Not logged in. Please run /login').waitFor({ timeout: 60_000 })
      await shoot(page, 'claude-trouble')
    },
  }),
})
