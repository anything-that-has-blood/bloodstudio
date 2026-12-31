// Row 2.1: models, materials, textures, sounds and skies go the same way as a mechanic: look, ask, compare, put in.
import assert from 'node:assert/strict'
import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { ENGINE, engines, git } from './game.mjs'
import { shoot, soundFor, until, walk } from './kit.mjs'
import { apart, ask, bring, colours, frameOf, picture, seen } from './part.mjs'

const from = join(engines, ENGINE)
/** Public files of bloodbit. */
const FILES = {
  'shield.png': 'packages/fray/hall/shield-rust.png',
  'planks.material': 'packages/fray/hall/planks.material',
  'planks.material.txt': 'packages/fray/hall/planks.material.txt',
  'bell.wav': 'tools/reader/samples/sound.wav',
  'evening.hdr': 'tools/reader/samples/picture.hdr',
}
const PARTS = [
  { file: 'assets/shield.png', kind: 'texture', name: 'Shield', group: 'Textures' },
  { file: 'assets/planks.material', kind: 'material', name: 'Planks', group: 'Materials' },
  { file: 'assets/bell.wav', kind: 'sound', name: 'Bell', group: 'Sounds' },
  { file: 'assets/evening.hdr', kind: 'look', name: 'Evening', group: 'Light and sky' },
  { file: 'assets/ranger.model', kind: 'model', name: 'Ranger', group: 'Models' },
]

let studio
let page
let folder
let looks
const partOf = async (one) => (await studio.whole()).parts.find((p) => p.address.endsWith(`#${one.file}`))
const open = async (one, version = '') => {
  await page.goto(`${studio.at}/part/${(await partOf(one)).id}${version && `/${version}`}`)
  await until(async () => frameOf(page)?.evaluate(() => globalThis.turns > 0), 'the game runs', 60_000)
  await until(async () => (await page.getByText('It begins in a moment').count()) === 0, 'the part is there', 30_000)
}

await walk({
  'each file of a game is a part of its kind, with a picture of its own': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/kinds.mjs') }))
    for (const [name, place] of Object.entries(FILES)) cpSync(join(from, place), join(folder, 'assets', name))
    git(folder, 'add', '-A')
    git(folder, 'commit', '-q', '-m', 'Files of each kind')
    await ask(studio, 'POST', `/projects/${studio.id}/again`)
    await until(async () => (await studio.whole()).parts.length === 10 && !(await studio.whole()).work.length, 'the files are parts, and have pictures', 200_000)
    const p = await studio.whole()
    assert.equal(p.trouble, '')
    for (const one of PARTS) {
      const part = await partOf(one)
      assert.deepEqual([part.kind, part.name], [one.kind, one.name])
      one.portrait = p.portraits.find((kept) => kept.part === part.id)?.picture
      assert(one.portrait, `${one.name} has a picture`)
    }
    await page.goto(studio.at)
    for (const one of PARTS) await page.getByRole('navigation').getByRole('link', { name: one.group }).waitFor()
  },
  'one sees each of them, and none is an empty room': async () => {
    looks = {}
    for (const one of PARTS) looks[one.name] = await colours(page, one.portrait)
    for (const one of PARTS) {
      const pen = looks[one.name]
      // The sky is above and the ground below. In the middle of the room is the thing.
      const middle = []
      for (let y = 20; y < 70; y++) for (let x = 0; x < 160; x++) middle.push(apart(pen.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 4), pen.slice(y * 160 * 4, y * 160 * 4 + 4)) > 0)
      const part = (middle.filter(Boolean).length / middle.length) * 100
      assert(part > 1, `${one.name}: one sees nothing in its picture (${part.toFixed(1)} of 100 points)`)
    }
  },
  'the page of a file offers what works for a file': async () => {
    for (const one of PARTS) {
      await open(one)
      // The clip of a model runs, and with it its place on the slider. Nobody changed anything.
      await page.waitForTimeout(400)
      assert.equal(await page.getByRole('button', { name: 'Keep as a version' }).count(), 0, `${one.name}: there is nothing to keep`)
      assert.equal(await page.getByRole('button', { name: 'Ask for sliders' }).count(), 0, `${one.name}: no helper can give it sliders`)
      await soundFor(page, one.name)
      await shoot(page, `kinds-${one.kind}`)
    }
  },
  'a helper makes each of them anew, and only that': async () => {
    for (const one of PARTS) {
      const part = await partOf(one)
      await page.goto(`${studio.at}/part/${part.id}`)
      await page.getByLabel('What should be different?').fill('Another one, please.')
      await page.getByRole('button', { name: 'Ask', exact: true }).click()
      await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 90_000 })
      const v = (await studio.whole()).versions.find((made) => made.part === part.id)
      one.version = v.id
      assert.deepEqual([v.trouble, v.held.map((h) => h.file)], ['', ['game/game.blood']], one.name)
      const files = git(folder, 'diff', '--name-only', 'HEAD', `refs/studio/${v.id}`).split('\n').sort()
      assert.deepEqual(files, ['assets/CREDITS.txt', one.file, `${one.file}.txt`].sort(), one.name)
      const far = apart(looks[one.name], await colours(page, v.picture))
      assert(far > 0.5, `${one.name}: the picture shows the new one (${far.toFixed(1)} of 100 points are different)`)
    }
  },
  'both stand side by side': async () => {
    const [shield] = PARTS
    await open(shield, `${shield.version}/with/game`)
    const sides = ['On the left', 'On the right']
    for (const side of sides) await page.getByRole('region', { name: side }).getByText('It begins in a moment').waitFor({ state: 'detached', timeout: 45_000 })
    await until(async () => apart(await seen(page, sides[0]), await seen(page, sides[1])) > 5, 'one sees that they are different', 20_000)
    await soundFor(page, 'Two files side by side')
    await shoot(page, 'kinds-compare')
  },
  'and one of them goes into the game': async () => {
    const [shield] = PARTS
    await open(shield, shield.version)
    const now = await picture(page)
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await studio.whole()).versions.find((v) => v.id === shield.version).state === 'in', 'it is in', 120_000)
    assert.equal(git(folder, 'rev-parse', 'HEAD:assets/shield.png'), git(folder, 'hash-object', join(from, 'packages/fray/hall/shield-teal.png')))
    await open(shield)
    assert(apart(now, await picture(page)) < 2, 'the game has the same one')
  },
})
