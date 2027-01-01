// Row 7.2: each screen can be used by keyboard alone, says what its controls are, and holds together in light and dark, on small and large windows.
// A small page stands in for the game, which answers like the real one: this walk is about the page, and other walks play.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { forgive, shoot, sleep, soundFor, until, visit, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

const GAME = `<!doctype html><title>A game</title><style>body{margin:0;background:#345;color:#fff}</style><body>A game<script>
  const now = { case: '', address: '', about: '', facts: 'It stands.', gone: 0, still: false, seconds: 0, faults: [], knobs: [
    { name: 'pace', kind: 'number', value: '2.4', first: '2.4', low: 0, high: 6, all: [] },
    { name: 'walks alone', kind: 'yes', value: 'yes', first: 'yes', low: 0, high: 0, all: [] },
    { name: 'ground', kind: 'choice', value: 'wood', first: 'wood', low: 0, high: 0, all: ['wood', 'stone'] },
    { name: 'again', kind: 'press', value: '', first: '', low: 0, high: 0, all: [] }] }
  addEventListener('message', (e) => {
    const [what, ...rest] = e.data.bloodbit.slice(8).split(' ')
    if (what === 'go') { now.gone++; now.case = decodeURIComponent(rest.join(' ').split('?')[0]) }
    if (what === 'set') { const value = rest.pop(); now.knobs.find((k) => k.name === rest.join(' ')).value = value }
    if (what === 'still') now.still = rest[0] !== 'no'
    parent.postMessage({ bloodbit: 'sandbox ' + JSON.stringify(now) }, '*')
  })
</script>`

let studio
let cookies
let invitation
let screens
/** Somebody who is signed in, with the small page in the place of each game. */
const come = async (more = {}) => {
  const page = await visit(more)
  await page.context().addCookies(cookies)
  await page.route('**/look/*/index.html*', (route) => route.fulfill({ contentType: 'text/html', body: GAME }))
  return page
}
const open = async (page, { at, is }) => {
  await page.goto(studio.home + at)
  await is(page).first().waitFor()
  await until(async () => !(await page.getByText('It begins in a moment').count()), 'the game is there')
}
const heading = (name) => (page) => page.getByRole('heading', { name, exact: true })

/** What is wider than its place, so that somebody has to push it sideways or cannot see it. */
const holds = async (page, name) => {
  const faults = await page.evaluate(() => {
    const out = []
    const say = (el) => `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent ?? '').trim().slice(0, 30)}"`
    for (const el of document.querySelectorAll('.top, .left, .centre > header, .body, .right, dialog')) if (el.scrollWidth > el.clientWidth + 1) out.push(`${say(el)} is ${el.scrollWidth} wide in ${el.clientWidth}`)
    const [title, actions] = [document.querySelector('.centre > header h1'), document.querySelector('.centre > header .row')]
    if (title && title.getBoundingClientRect().width < 30) out.push('there is no room for the title')
    for (const el of document.querySelectorAll('.centre > header *')) {
      const [a, b] = [el.getBoundingClientRect(), el.closest('header').getBoundingClientRect()]
      if (el.checkVisibility({ visibilityProperty: true }) && (a.bottom > b.bottom + 1 || a.top < b.top - 1)) out.push(`${say(el)} sticks out of its bar`)
    }
    if (title && actions && [...title.parentElement.children].some((el) => el !== actions && el.getBoundingClientRect().right > actions.getBoundingClientRect().left + 1 && el.getBoundingClientRect().bottom > actions.getBoundingClientRect().top + 1 && actions.childElementCount)) out.push('the title lies below the buttons')
    return out
  })
  assert.deepEqual(faults, [], `${name} does not hold together`)
}

/** Goes through all of a page with the Tab key. Each control has to be on the way, in the order of the page, and one has to see where one is. */
const byKeyboard = async (page, name) => {
  await page.evaluate(() => {
    window.met = []
    window.left = false
    window.controls = () =>
      [...document.querySelectorAll('a[href], button, input, select, textarea, summary')].filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.disabled && el.tabIndex >= 0)
    window.calls = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.innerText || el.placeholder || el.title || '').trim().slice(0, 40)}"`
  })
  const faults = []
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press('Tab')
    const said = await page.evaluate(async () => {
      // The page learns only after the key that a game has the keys now, and draws the line then. No person sees less than a drawn picture.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const el = document.activeElement
      // After the last control the keys leave the page, and the next Tab begins at its top. Who began in the middle, as in a game, goes on there once.
      if ((!el || el === document.body) && !window.left && !window.met.includes(window.controls()[0])) return { out: (window.left = true) }
      if (!el || el === document.body || window.met[0] === el) return { end: true }
      if (window.met.at(-1) === el) return { stuck: window.calls(el) }
      const before = window.met.at(-1)
      window.met.push(el)
      // The game on the page Play has the keys from the start, so the first control may come after the last one.
      const around = el === window.controls()[0] && window.met.length > 1
      if (!around && before?.isConnected && !(before.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return { fault: `${window.calls(el)} comes too late` }
      let ring = el
      while (ring && getComputedStyle(ring).outlineStyle === 'none') ring = ring.parentElement
      if (!ring) return { fault: `one does not see that one is at ${window.calls(el)}` }
      const { outlineWidth, outlineOffset } = getComputedStyle(ring)
      const out = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset)
      const box = ring.getBoundingClientRect()
      for (let up = ring.parentElement; up && up !== document.body; up = up.parentElement) {
        if (getComputedStyle(up).overflow === 'visible') continue
        const place = up.getBoundingClientRect()
        const cut = Math.max(place.left - box.left, place.top - box.top, box.right - place.right, box.bottom - place.bottom) + out
        if (cut > 1.5 && box.height < place.height && box.width < place.width) return { fault: `the line around ${window.calls(el)} is cut by .${up.className}` }
      }
      return {}
    })
    if (said.fault) faults.push(said.fault)
    assert(!said.stuck, `${name}: one does not get away from ${said.stuck}`)
    if (said.end) break
  }
  // What a page draws anew meanwhile counts by its name.
  faults.push(...(await page.evaluate(() => {
    const names = new Set(window.met.map(window.calls))
    return window.controls().filter((el) => !window.met.includes(el) && !names.has(window.calls(el))).map((el) => `one does not get to ${window.calls(el)}`)
  })))
  assert.deepEqual(faults, [], `${name} by keyboard`)
}

const focused = (page) => page.evaluate(() => (document.activeElement.getAttribute('aria-label') || document.activeElement.innerText || document.activeElement.tagName).trim())
/** Opens a dialog by keyboard, writes at once, stays in it, and is back where one was after Escape. */
const dialog = async (page, opener, writes) => {
  await opener.focus()
  const was = await focused(page)
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor()
  await until(() => page.evaluate(() => !!document.activeElement.closest('dialog')), 'the dialog has the keys')
  if (writes) assert.equal(await page.evaluate(() => ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)), true, `after "${was}" one can write at once, and not only close it`)
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    assert(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog')), `the keys go behind the dialog of "${was}"`)
  }
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await focused(page), was, 'after the dialog one is where one was')
}

let page
await walk({
  'a game with a version, a helper that works, and an invitation': async () => {
    const got = await bring({ mode: 'serve', script: join(import.meta.dirname, 'scripts/slow.mjs') })
    studio = got.studio
    cookies = await got.page.context().cookies()
    const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
    await ask(studio, 'POST', `/projects/${studio.id}/ideas`, { words: 'A fox that follows the ranger' })
    await until(async () => (await studio.whole()).work.length === 0, 'the version is built', 120_000)
    await ask(studio, 'POST', `/projects/${studio.id}/parts/jump/ask`, { from: '', words: 'Higher.', minutes: 20 })
    ;({ link: invitation } = await ask(studio, 'POST', '/workspaces/home/invites', { email: 'bob@yard.test', role: 'viewer' }))
    await until(async () => (await studio.whole()).versions[0].steps.length > 0, 'the first step', 120_000)
    const p = `/p/${studio.id}`
    screens = {
      Projects: { at: '/', is: (page) => page.getByText('Open another game') },
      'Open a game': { at: '/open', is: heading('Which game do you want to work on?') },
      'Start a new game': { at: '/new', is: heading('What do you want to begin with?') },
      Overview: { at: p, is: heading('Mechanics') },
      'All mechanics': { at: `${p}/mechanic`, is: heading('Mechanics') },
      'A part': { at: `${p}/part/stairs/game`, is: (page) => page.getByRole('slider', { name: 'Pace' }) },
      'A version': { at: `${p}/part/stairs/${id}`, is: (page) => page.getByRole('slider', { name: 'Pace' }) },
      'Two versions': { at: `${p}/part/stairs/${id}/with/game`, is: heading('What is different') },
      'A helper at work': { at: `${p}/part/jump`, is: (page) => page.getByRole('button', { name: 'Stop and show me' }) },
      Idea: { at: `${p}/idea`, is: heading('What the game is') },
      'For later': { at: `${p}/later`, is: heading('For later') },
      'Being made': { at: `${p}/made`, is: heading('Now') },
      History: { at: `${p}/history`, is: (page) => page.getByText('A new game') },
      Source: { at: `${p}/source`, is: (page) => page.getByRole('heading', { name: 'All files' }) },
      'A file': { at: `${p}/source/files/game/game.blood`, is: (page) => page.getByRole('region', { name: 'game/game.blood' }) },
      Play: { at: `${p}/play`, is: heading('Written down') },
      Settings: { at: '/settings', is: (page) => page.getByRole('button', { name: 'Connect GitHub' }) },
      People: { at: '/people', is: heading('Name of the workspace') },
    }
  },
  'each screen has names for all, and holds together, small and large, light and dark': async () => {
    for (const [width, height, dark] of [[1280, 800, false], [1440, 900, true], [1920, 1080, false], [390, 844, true], [844, 390, false]]) {
      const phone = Math.min(width, height) < 500
      const page = await come({ width, height, dark, ...(phone ? { isMobile: true, hasTouch: true } : {}) })
      for (const [name, screen] of Object.entries(screens)) {
        await open(page, screen)
        await soundFor(page, `${name}, ${width} wide, ${dark ? 'dark' : 'light'}`)
        await holds(page, `${name}, ${width} wide`)
      }
      await page.context().close()
    }
  },
  'with long names nothing is pushed out': async () => {
    const LONG = 'Donaudampfschifffahrtsgesellschaft and the very long way over the hills'
    for (const [width, height] of [[1280, 800], [390, 844]]) {
      const page = await come({ width, height, dark: false })
      await page.route(/\/api\/(projects\/[^/]+|workspaces\/home(\/projects)?|me)$/, async (route) => {
        const answer = await route.fetch()
        let body = await answer.text()
        for (const name of ['Three Embers', 'Stairs', 'Ada', "Ada's workspace"]) body = body.replaceAll(`"name":"${name}"`, `"name":"${LONG}"`)
        await route.fulfill({ response: answer, body: body.replaceAll('"name":"Jump"', `"name":"${LONG.replaceAll(' ', '')}"`).replaceAll('A new game', LONG.replaceAll(' ', '')) })
      })
      for (const name of ['Projects', 'Overview', 'A version', 'Two versions', 'A helper at work', 'Being made', 'Play', 'People', 'Settings']) {
        await open(page, screens[name])
        await soundFor(page, `${name} with long names, ${width} wide`)
        await holds(page, `${name} with long names, ${width} wide`)
        if (['Overview', 'A version'].includes(name)) await shoot(page, `everybody-long-${width}-${name === 'Overview' ? 'overview' : 'version'}`)
      }
      await page.context().close()
    }
  },
  'who is not signed in can do it all by keyboard, too': async () => {
    const page = await visit({ dark: false })
    await page.goto(studio.home)
    await page.getByRole('heading', { name: 'Log in' }).waitFor()
    await soundFor(page, 'Log in')
    await byKeyboard(page, 'Log in')
    await page.goto(invitation)
    await page.getByLabel('Your name').waitFor()
    await soundFor(page, 'An invitation')
    await byKeyboard(page, 'An invitation')
    await page.context().close()
  },
  'one keeps the place in the menu when something in the game changes': async () => {
    const page = await come({ width: 1280, height: 800 })
    await open(page, screens.Overview)
    const link = page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'History' })
    await link.focus()
    const heard = page.waitForResponse((answer) => answer.url().endsWith(`/api/projects/${studio.id}`) && answer.ok())
    await ask(studio, 'POST', `/projects/${studio.id}/ideas`, { words: 'Snow in the last wood' })
    await (await heard).finished()
    await sleep(300)
    assert.equal(await focused(page), 'History', 'the link has the keys still')
    await page.context().close()
  },
  'the Tab key goes through each screen, and one sees where one is': async () => {
    page = await come({ width: 1280, height: 800 })
    for (const [name, screen] of Object.entries(screens)) {
      await open(page, screen)
      await byKeyboard(page, name)
      if (name === 'A part') await shoot(page, 'everybody-keyboard')
    }
  },
  'the keys get into a game, and out of it when the game leaves the Tab key alone': async () => {
    for (const name of ['A part', 'Play']) {
      await open(page, screens[name])
      await page.getByRole('button', { name: 'Play with the keys' }).focus()
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(() => document.activeElement.tagName), 'IFRAME', `${name}: the game has the keys`)
      const isSeen = () => page.evaluate(() => getComputedStyle(document.querySelector('.stage')).outlineStyle !== 'none')
      await until(isSeen, `${name}: one sees that the game has them`, 3000)
      // For the browser the frame has no focus any more when something in it does.
      const inside = page.frames().find((frame) => frame.url().includes('/look/'))
      await inside.evaluate(() => {
        const button = document.body.appendChild(document.createElement('button'))
        button.focus()
      })
      await sleep(200)
      assert(await isSeen(), `${name}: one sees it also at a button of the game`)
      await inside.evaluate(() => document.querySelector('button').remove())
      await page.getByRole('button', { name: 'Play with the keys' }).focus()
      await until(async () => !(await isSeen()), `${name}: outside of the game one does not see it`, 3000)
      await page.keyboard.press('Enter')
      await page.keyboard.press('Tab')
      await until(() => page.evaluate(() => document.activeElement.matches('button, a')), `${name}: the Tab key leaves the game`)
    }
  },
  'a page that opens by keyboard takes the keys along': async () => {
    await open(page, screens.Overview)
    await page.getByRole('navigation').getByRole('link', { name: 'Idea' }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: 'What the game is' }).waitFor()
    await until(async () => (await focused(page)) === 'Idea', async () => 'one is at the new page')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA', 'the next one is the first field')
  },
  'dialogs take the keys, let them go with Escape, and give them back': async () => {
    await open(page, screens.Overview)
    await dialog(page, page.getByRole('button', { name: 'New part' }), true)
    await open(page, screens['A part'])
    await dialog(page, page.getByRole('button', { name: 'Correct what it is made of' }), true)
    await open(page, screens['A helper at work'])
    await dialog(page, page.getByRole('button', { name: 'Say something' }), true)
    await open(page, screens['For later'])
    await dialog(page, page.getByRole('button', { name: 'Do it now' }).first(), true)
  },
  'so does a dialog whose work is done': async () => {
    await open(page, screens['A helper at work'])
    await page.getByRole('button', { name: 'Say something' }).focus()
    await page.keyboard.press('Enter')
    await page.getByLabel('What you want to say').fill('Not too high!')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await until(async () => (await focused(page)) === 'Say something', 'one is where one was')
  },
  'and so does a menu, and the dialog that it opens': async () => {
    await open(page, screens.Projects)
    const button = page.getByRole('button', { name: /^Workspace:/ })
    await button.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('menu').waitFor()
    await until(() => page.evaluate(() => document.activeElement.role === 'menuitem'), 'the menu has the keys')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await page.getByRole('menu').waitFor({ state: 'detached' })
    assert.match(await focused(page), /^Workspace:/)
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: 'New workspace' }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    assert.match(await focused(page), /^Workspace:/)
  },
  'a button that did its work still has the keys': async () => {
    await open(page, screens.Overview)
    await page.getByRole('button', { name: 'Look at the files again' }).focus()
    await page.keyboard.press('Enter')
    await until(async () => (await focused(page)) === 'Look at the files again', 'one is where one was')
    await sleep(500)
    assert.equal(await focused(page), 'Look at the files again')
    await until(async () => !(await studio.whole()).work.some((w) => w.kind === 'bring'), 'the studio has looked', 60_000)
  },
  'words that nobody sent stay with their part, whatever happens': async () => {
    const field = page.getByLabel('What should be different?')
    await open(page, screens['A part'])
    await field.fill('Wider steps')
    await page.getByRole('navigation').getByRole('link', { name: /Carry/ }).click()
    await page.getByRole('heading', { name: 'Carry', level: 1 }).waitFor()
    await until(async () => (await field.inputValue()) === '', 'the words of the stairs are not for this part')
    await page.getByRole('navigation').getByRole('link', { name: 'Idea' }).click()
    await page.getByLabel('What the game is').fill('A walk in the dark.')
    await page.getByRole('navigation').getByRole('link', { name: 'Overview' }).click()
    await page.getByRole('button', { name: 'New part' }).click()
    await page.getByLabel('What should it be?').fill('A second jump.')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'New part' }).click()
    assert.equal(await page.getByLabel('What should it be?').inputValue(), 'A second jump.')
    await page.keyboard.press('Escape')
    await open(page, screens.Idea)
    assert.equal(await page.getByLabel('What the game is').inputValue(), 'A walk in the dark.')
    await open(page, screens['A part'])
    assert.equal(await field.inputValue(), 'Wider steps')
  },
  'what happens elsewhere does not begin a game anew that one looks at': async () => {
    await open(page, screens['Two versions'])
    await page.evaluate(() => {
      for (const frame of document.querySelectorAll('iframe')) frame.dataset.same = 'yes'
    })
    await ask(studio, 'POST', `/projects/${studio.id}/ideas`, { words: 'Something else' })
    await sleep(1500)
    assert.equal(await page.locator('iframe[data-same]').count(), 2, 'both games began anew')
  },
  'on a touch screen a touch beside a dialog or a menu only closes it': async () => {
    const phone = await come({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await open(phone, screens.Overview)
    await phone.getByRole('button', { name: 'New part' }).tap()
    await phone.getByRole('dialog').waitFor()
    await phone.getByLabel('Name').fill('Fox')
    // The place between the fields belongs to the dialog.
    const box = await phone.getByRole('dialog').boundingBox()
    await phone.touchscreen.tap(box.x + 6, box.y + box.height / 2)
    await sleep(300)
    assert.equal(await phone.getByRole('dialog').count(), 1, 'a touch at the edge closes it')
    const link = await phone.getByRole('navigation').getByRole('link', { name: 'Idea' }).boundingBox()
    await phone.touchscreen.tap(link.x + link.width / 2, link.y + link.height / 2)
    await phone.getByRole('dialog').waitFor({ state: 'detached' })
    await sleep(300)
    assert.equal(new URL(phone.url()).pathname, screens.Overview.at)
    await open(phone, screens.Projects)
    await phone.getByRole('button', { name: /^Workspace:/ }).tap()
    await phone.getByRole('menu').waitFor()
    const card = await phone.getByRole('link', { name: /Three Embers/ }).boundingBox()
    await phone.touchscreen.tap(card.x + card.width / 2, card.y + card.height - 20)
    await phone.getByRole('menu').waitFor({ state: 'detached' })
    await sleep(300)
    assert.equal(new URL(phone.url()).pathname, '/', 'it pressed what is below')
    await phone.context().close()
  },
  'without WebGPU each place of a game says so in plain words': async () => {
    const plain = await come({ width: 1280, height: 800, dark: false })
    await plain.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }))
    for (const name of ['A version', 'Two versions', 'Play']) {
      await plain.goto(studio.home + screens[name].at)
      await plain.getByText('This browser cannot show games').first().waitFor()
      assert.equal(await plain.locator('iframe').count(), 0, `${name} begins a game that cannot show itself`)
      assert.equal(await plain.getByText('It begins in a moment').count(), 0)
      await soundFor(plain, `${name} without WebGPU`)
      if (name === 'A version') await shoot(plain, 'everybody-no-webgpu')
    }
    await plain.context().close()
  },
  'whoever wants less movement gets less': async () => {
    for (const [reducedMotion, moves] of [['no-preference', true], ['reduce', false]]) {
      const one = await come({ width: 1280, height: 800, reducedMotion })
      await open(one, screens.Overview)
      await one.evaluate(() => {
        window.moved = []
        document.addEventListener('transitionrun', (e) => window.moved.push(e.propertyName), true)
      })
      await one.getByRole('button', { name: 'New part' }).click()
      await one.getByLabel('Name').waitFor()
      await sleep(400)
      const moved = await one.evaluate(() => window.moved)
      assert(moved.includes('opacity'), 'it does not come softly')
      assert.equal(moved.some((what) => ['transform', 'translate', 'scale'].includes(what)), moves, reducedMotion)
      await one.context().close()
    }
  },
  'and all of this left no trouble': async () => {
    forgive('ERR_ABORTED')
  },
})
