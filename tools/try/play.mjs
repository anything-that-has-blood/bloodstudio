// Row 4.1: a person plays the whole game in the page, and writes down what they notice. The phone is one that the browser pretends to be: no real one was tried.
import assert from 'node:assert/strict'
import { frameOf, moves, bring, drawn, picture } from './part.mjs'
import { shoot, sleep, soundFor, until, visit, walk } from './kit.mjs'

let studio
let page

/** A finger goes to `to`, both in the window, and stays there while `meanwhile` runs. */
const drag = async (page, from, to, meanwhile) => {
  const touch = await page.context().newCDPSession(page)
  const at = ([x, y]) => ({ touchPoints: [{ x, y }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', ...at(from) })
  for (const part of [0.25, 0.5, 0.75, 1]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', ...at(from.map((n, i) => n + (to[i] - n) * part)) })
  await meanwhile()
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** Somebody with a phone opens the project, plays with a finger, and writes down what they notice. */
const onPhone = async (name, size, words) => {
  const phone = await visit({ ...size, isMobile: true, hasTouch: true })
  await phone.goto(studio.at)
  await phone.getByRole('link', { name: 'Play', exact: true }).tap()
  const stage = phone.locator('.stage')
  await phone.getByTitle('The game', { exact: true }).waitFor()
  await until(async () => (await drawn(phone)) > 40, 'the game is on the screen', 60_000)
  await sleep(1500)
  await stage.scrollIntoViewIfNeeded()
  const box = await stage.boundingBox()
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height, `the whole game is in the window: ${JSON.stringify(box)}`)
  await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await sleep(1500)
  await shoot(phone, `play-${name}`)
  const before = await picture(phone)
  // The left half of the game is its stick.
  const from = [box.x + box.width * 0.2, box.y + box.height * 0.7]
  const scrolled = await phone.evaluate(() => scrollY)
  await drag(phone, from, [from[0], from[1] - box.height * 0.3], async () => {
    await until(() => moves(phone, before, 5), 'the ranger walks', 30_000)
    await shoot(phone, `play-${name}-walks`)
  })
  assert.equal(await phone.evaluate(() => scrollY), scrolled, 'the finger moves the ranger and not the page')
  const field = phone.getByLabel('What do you notice?')
  await field.tap()
  await field.fill(words)
  await phone.getByLabel('What it is about').selectOption({ label: 'Jump' })
  await phone.getByRole('button', { name: 'Write it down' }).tap()
  await phone.getByRole('listitem').filter({ hasText: words }).waitFor()
  assert.equal(await field.inputValue(), '', 'the field is empty again')
  assert.ok((await studio.whole()).ideas.some((idea) => idea.part === 'jump' && idea.words === words))
  await soundFor(phone, `Play on a phone, ${name}`)
  await shoot(phone, `play-${name}-written`)
  await phone.context().close()
}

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
    await until(async () => (await drawn(page)) > 40, 'the game is on the screen', 60_000)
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
  'on a phone that the browser pretends to be, a finger plays it': async () => {
    await page.goto('about:blank')
    await onPhone('phone', { width: 390, height: 844 }, 'The sky is too dark.')
  },
  'and also when that phone lies on its side': () => onPhone('phone-side', { width: 844, height: 390 }, 'The ranger is too small.'),
})
