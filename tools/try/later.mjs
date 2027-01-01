// Row 2.5 and 2.10: a person writes down all that they want to make, without beginning it, and then begins several of them. Those that find no free helper wait, and all go into the game.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { folder, shoot, soundFor, until, visit, walk } from './kit.mjs'
import { bring } from './part.mjs'

const place = folder('script')
const open = join(place, 'open')
/** Each new part gets a case of its own. A helper waits until the walk has seen that the others wait for it. */
writeFileSync(
  join(place, 'script.mjs'),
  `import { existsSync } from 'node:fs'
export default async (h) => {
  const name = (await h.hear()).match(/exactly the name "([a-z-]+)"/)[1]
  while (!existsSync(${JSON.stringify(open)})) await h.sleep(200)
  const before = Number(h.read('game/cases.blood').match(/\\(str, str\\); (\\d+)\\]/)[1])
  h.change('game/cases.blood', '(str, str); ' + before + ']', '(str, str); ' + (before + 1) + ']')
  h.change('game/cases.blood', '    ("lost",', '    ("' + name + '", "The ranger has something new")\\n    ("lost",')
  h.change('game/cases.blood', '            "jump" =>', '            "' + name + '" => { play.walker.jump(JUMP) }\\n            "jump" =>')
  const seen = h.look()
  if (!seen.includes('It builds')) throw new Error(seen)
  h.say('It is there.')
}
`,
)

let studio
let page
const list = () => page.getByRole('main').getByRole('listitem')
const versions = async () => (await studio.whole()).versions
const named = async (part) => (await versions()).find((v) => v.part === part)

await walk({
  'a new part can be kept for later, and nothing begins': async () => {
    ;({ studio, page } = await bring({ script: join(place, 'script.mjs') }))
    await page.goto(studio.at)
    await page.getByRole('button', { name: 'New part' }).click()
    await page.getByLabel('Name').fill('Glide')
    await page.getByLabel('What should it be?').fill('One sails down slowly.')
    await shoot(page, 'later-new')
    await page.getByRole('button', { name: 'Keep it for later' }).click()
    await page.getByText('It is on the list for later.').waitFor()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    assert.deepEqual([(await versions()).length, (await studio.whole()).ideas.length], [0, 1])
  },
  'so can a change of a part': async () => {
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').fill('A little higher.')
    await page.getByRole('button', { name: 'Keep it for later' }).click()
    await page.getByText('It is on the list for later.').waitFor()
    assert.equal((await studio.whole()).ideas.find((i) => i.words === 'A little higher.').part, 'jump')
  },
  'the list takes as many as one likes, and each can be changed': async () => {
    await page.getByRole('link', { name: 'For later' }).click()
    for (const words of ['Swim\nOne swims through the lake.', 'Dive\nOne goes under water.', 'A fox that follows the ranger']) {
      await page.getByLabel('Something for later').fill(words)
      await page.getByRole('button', { name: 'Add' }).click()
      await list().filter({ hasText: words.split('\n')[0] }).waitFor()
    }
    assert.equal(await list().count(), 5)
    const fox = list().filter({ hasText: 'A fox that' })
    await fox.getByRole('button', { name: 'Change' }).click()
    await page.getByLabel('Other words').fill('A cat that follows the ranger')
    await page.getByRole('button', { name: 'Save' }).click()
    await list().filter({ hasText: 'A cat that' }).waitFor()
    await soundFor(page, 'For later')
    await shoot(page, 'later')
    const phone = await visit({ width: 390, height: 844 })
    await phone.context().addCookies(await page.context().cookies())
    await phone.goto(`${studio.at}/later`)
    await phone.getByText('A cat that').waitFor()
    await soundFor(phone, 'For later on a phone')
    await shoot(phone, 'later-phone')
    await phone.context().close()
  },
  'what one does not want goes away, and comes back': async () => {
    const cat = list().filter({ hasText: 'A cat that' })
    await cat.getByRole('button', { name: 'Forget it' }).click()
    await cat.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Bring it back' }).click()
    await cat.waitFor()
  },
  'several begin one after the other, and one waits for a helper': async () => {
    for (const [name, words] of [['Glide', 'One sails down slowly.'], ['Swim', 'One swims through the lake.'], ['Dive', 'One goes under water.']]) {
      await page.goto(`${studio.at}/later`)
      await list().filter({ hasText: name }).getByRole('button', { name: 'Do it now' }).click()
      assert.deepEqual([await page.getByLabel('Name').inputValue(), await page.getByLabel('What should it be?').inputValue()], [name, words])
      await page.getByRole('button', { name: 'Make it' }).click()
      await page.getByRole('button', { name: 'Stop and show me' }).waitFor()
    }
    await page.locator('a[href$="/made"]').click()
    await page.getByRole('heading', { name: 'These begin when a helper is free' }).waitFor()
    await soundFor(page, 'Being made, and waiting')
    await shoot(page, 'later-waits')
    assert.deepEqual((await studio.whole()).work.filter((w) => w.kind === 'ask').map((w) => w.state).sort(), ['running', 'running', 'waiting'])
    writeFileSync(open, '')
    await until(async () => (await versions()).every((v) => v.state !== 'making'), 'all three are done', 240_000)
    assert.deepEqual((await versions()).map((v) => [v.part, v.state, v.trouble]).sort(), [['dive', 'new', ''], ['glide', 'new', ''], ['swim', 'new', '']])
  },
  'all of them go into the game': async () => {
    for (const part of ['glide', 'swim', 'dive']) {
      const { id } = await named(part)
      await page.goto(`${studio.at}/part/${part}/${id}`)
      await page.getByRole('button', { name: 'Put it in the game' }).click()
      await until(async () => (await named(part)).state === 'in' || (await named(part)).trouble, `${part} goes in`, 180_000)
      assert.deepEqual([part, (await named(part)).trouble], [part, ''])
    }
    const { parts } = await studio.whole()
    for (const part of ['glide', 'swim', 'dive', 'jump', 'lost']) assert(parts.some((p) => p.id === part), part)
    assert.deepEqual((await studio.whole()).ideas.filter((i) => i.state === 'new').length, 2)
  },
})
