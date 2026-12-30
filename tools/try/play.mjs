// Row 4.1: a person plays the whole game in the page, and writes down what they notice.
import assert from 'node:assert/strict'
import { frameOf, moves, bring, picture } from './part.mjs'
import { shoot, sleep, soundFor, until, walk } from './kit.mjs'

let studio
let page

// Without a graphics card a large window of a game takes the whole processor.
await walk({
  'the whole game is built when somebody wants to play it': async () => {
    ;({ studio, page } = await bring({ visitor: { width: 1100, height: 700 } }))
    await page.goto(studio.at)
    await page.getByRole('link', { name: 'Play', exact: true }).click()
    await page.getByText('The whole game is being built.').waitFor()
    await page.getByTitle('The game', { exact: true }).waitFor({ timeout: 200_000 })
  },
  'it shows itself, and listens to the keys': async () => {
    await until(async () => frameOf(page), 'the frame')
    const paper = await picture(page)
    await until(() => moves(page, paper, 40), 'the game is on the screen', 60_000)
    await sleep(1500)
    // Nobody clicked: the keys go to the game by themselves.
    const before = await picture(page)
    await page.keyboard.press('Enter')
    await page.keyboard.down('KeyW')
    await until(() => moves(page, before, 5), 'the ranger walks', 30_000)
    await page.keyboard.up('KeyW')
    await soundFor(page, 'Play')
    await shoot(page, 'play')
  },
  'what they notice comes on the list, with its part': async () => {
    await page.getByLabel('What do you notice?').fill('The jump feels heavy.')
    await page.getByLabel('What it is about').selectOption({ label: 'Jump' })
    await page.getByRole('button', { name: 'Write it down' }).click()
    await page.getByRole('listitem').filter({ hasText: 'The jump feels heavy.' }).waitFor()
    const [idea] = (await studio.whole()).ideas
    assert.deepEqual([idea.part, idea.words, idea.state], ['jump', 'The jump feels heavy.', 'new'])
  },
  'from there it goes to a helper': async () => {
    await page.getByRole('button', { name: 'Do it now' }).click()
    await page.getByRole('heading', { name: 'Jump', exact: true }).waitFor()
    assert.equal(await page.getByLabel('What should be different?').inputValue(), 'The jump feels heavy.')
  },
  'the second time it is there at once': async () => {
    await page.getByRole('link', { name: 'Play', exact: true }).click()
    await page.getByTitle('The game', { exact: true }).waitFor({ timeout: 3000 })
  },
})
