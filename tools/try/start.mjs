// Row 2.8: a person who has no game begins one: from each small finished one that the page offers, or from an empty floor with an idea.
//
//   node tools/try/start.mjs --pictures   also writes the pictures of the page, into web/src/games
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ENGINE, engines, game, git } from './game.mjs'
import { folder, forgive, root, shoot, sleep, soundFor, start, until, visit, walk } from './kit.mjs'
import { signIn } from './owner.mjs'
import { ask, colours, drawn, work } from './part.mjs'

const home = folder('home')
const games = join(home, 'Games')
/** What the page offers, with the name that the game has in the engine, and the parts that it has. */
const OFFERS = {
  Adventure: { name: 'Three Embers', id: 'adventure', parts: ['Stairs', 'Jump', 'Carry', 'Steps', 'Lost', 'Ranger'] },
  'House with guards': { name: 'Night House', id: 'rooms', parts: ['Door', 'Guard'] },
  'Jump and run': { name: 'Coin Hop', id: 'platformer', parts: ['The whole game'] },
  Shooter: { name: 'Hold the yard', id: 'shooter', parts: ['The whole game'] },
  'Tower defence': { name: 'Towers', id: 'defence', parts: ['The whole game'] },
}
const PICTURES = process.argv.includes('--pictures')
const NAME = 'Ice "ball" $1'

// Git as the studio calls it. It waits when somebody named the words of a command, so that the power goes exactly then.
const pause = join(folder('git'), 'pause')
const shim = folder('shim')
const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim()
writeFileSync(join(shim, 'git'), `#!/bin/sh\ncase " $* " in *"$(cat '${pause}' 2>/dev/null || echo nobody says this)"*) echo $$ > '${pause}.here'; exec sleep 600 ;; esac\nexec '${real}' "$@"\n`, { mode: 0o755 })

const env = { ENGINES: engines, WORK: work, LOOK_IN: home, PATH: `${shim}${delimiter}${process.env.PATH}`, HELPER: `node ${join(import.meta.dirname, 'own-helper.mjs')} ${join(import.meta.dirname, 'scripts/start.mjs')}` }
let studio
let page

const choose = async (offer, name, idea) => {
  await page.goto(`${studio.home}/new`)
  await page.getByRole('radio', { name: offer }).check()
  await page.getByLabel('What is your game called?').fill(name)
  if (idea) await page.getByLabel('What shall it become?').fill(idea)
  await page.getByRole('button', { name: 'Start it' }).click()
}
const idHere = () => new URL(page.url()).pathname.split('/')[2]
const whole = (id) => ask(studio.home, 'GET', `/projects/${id}`)
/** Waits for the pictures of all parts of the game that is open, and gives their names. */
const pictured = async () => {
  const id = idHere()
  const p = await until(
    async () => {
      const p = await whole(id)
      assert.equal(p.trouble, '')
      return p.page && p.parts.length > 0 && p.parts.every((one) => p.portraits.some((q) => q.part === one.id)) && p
    },
    'each part has a picture',
    400_000,
  )
  for (const { part, picture } of p.portraits) {
    const all = await colours(page, picture)
    const same = all.filter((c, i) => Math.abs(c - all[i % 4]) < 8).length / all.length
    assert(same < 0.98, `the picture of ${part} is empty`)
  }
  return p
}
/** Nobody needs its pictures. */
const forgetIt = async () => {
  const id = idHere()
  await page.goto(`${studio.home}/new`)
  await until(async () => ask(studio.home, 'DELETE', `/projects/${id}`).then(() => true, () => false), 'it is off the list', 400_000)
}
const list = (at) => git(at, 'ls-tree', '-r', 'HEAD').split('\n')

await walk({
  'the first screen offers it beside the games that are there': async () => {
    studio = await start({ env })
    // For each game the studio builds three more copies ahead, for helpers. Here that would only take time from the rest.
    const db = new DatabaseSync(join(studio.data, 'studio.db'))
    db.exec("CREATE TRIGGER no_copies AFTER INSERT ON jobs WHEN NEW.kind = 'warm' BEGIN DELETE FROM jobs WHERE id = NEW.id; END")
    db.close()
    page = await visit()
    await page.goto(studio.home)
    await page.getByRole('link', { name: 'Start a new game' }).waitFor()
    await soundFor(page, 'The first screen')
    await shoot(page, 'start-first')
    await page.getByRole('link', { name: 'Start a new game' }).click()
    await page.getByRole('heading', { name: 'What do you want to begin with?' }).waitFor()
    await page.getByText(games).waitFor()
    assert.deepEqual(await page.locator('.firsts strong').allInnerTexts(), [...Object.keys(OFFERS), 'Empty floor'])
    assert.equal(await page.getByRole('button', { name: 'Start it' }).isDisabled(), true, 'it has no name yet')
    await until(async () => PICTURES || page.locator('.firsts img').evaluateAll((all) => all.length === 6 && all.every((el) => el.naturalWidth === 480)), 'each has its picture')
    await soundFor(page, 'A new game')
    await shoot(page, 'start-new')
    for (const [name, dark] of [['start-phone', false], ['start-phone-dark', true]]) {
      const phone = await visit({ width: 390, height: 844, dark, isMobile: true, hasTouch: true })
      await phone.goto(`${studio.home}/new`)
      await phone.getByText(games).waitFor()
      await soundFor(phone, 'A new game on a phone')
      await phone.screenshot({ path: join(root, `dist/try/${name}.png`), fullPage: true })
      await phone.context().close()
    }
    const light = await visit({ dark: false })
    await light.goto(studio.home)
    await light.getByRole('link', { name: 'Start a new game' }).waitFor()
    await shoot(light, 'start-first-light')
    await light.goto(`${studio.home}/new`)
    await light.getByText(games).waitFor()
    await soundFor(light, 'A new game in light')
    await shoot(light, 'start-new-light')
    await light.context().close()
  },
  'with a name and an idea it is there, and the button says so meanwhile': async () => {
    // A folder of the person with the same name stays as it is.
    mkdirSync(join(games, 'ice-ball-1'), { recursive: true })
    writeFileSync(join(games, 'ice-ball-1/mine.txt'), 'Mine.')
    let go
    const held = new Promise((done) => (go = done))
    let asked = 0
    await page.route(/\/new$/, async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      asked++
      await held
      await route.continue()
    })
    await page.getByRole('radio', { name: 'Empty floor' }).check()
    await page.getByLabel('What is your game called?').fill(NAME)
    await page.getByLabel('What shall it become?').fill('A ball of ice that nobody can stop.')
    const button = page.getByRole('button', { name: /^Start(ing)? it/ })
    await button.scrollIntoViewIfNeeded()
    const before = await button.boundingBox()
    await button.click()
    await until(async () => (await button.getAttribute('aria-busy')) === 'true' && (await button.isDisabled()), 'the button works')
    assert.deepEqual(await button.boundingBox(), before, 'the button changed its size')
    await shoot(page, 'start-busy')
    await button.click({ force: true })
    go()
    await page.getByRole('heading', { name: NAME, level: 1 }).waitFor()
    assert.equal(asked, 1)
    await page.unroute(/\/new$/)
    await page.locator('.cards').getByRole('link', { name: /^The whole game/ }).waitFor()
    await shoot(page, 'start-made')
  },
  'it is a game of its own on the disk, and nothing else was touched': async () => {
    const at = join(games, 'ice-ball-1-2')
    await page.getByText(at).waitFor()
    assert.deepEqual(readdirSync(games).sort(), ['ice-ball-1', 'ice-ball-1-2'])
    assert.deepEqual(readdirSync(join(games, 'ice-ball-1')), ['mine.txt'])
    assert.equal(git(at, 'status', '--porcelain'), '')
    assert.equal(git(at, 'log', '--format=%s'), 'A new game')
    assert.equal(git(at, 'rev-parse', 'HEAD:bloodbit'), ENGINE)
    assert.equal(readFileSync(join(at, 'docs/idea.md'), 'utf8'), 'A ball of ice that nobody can stop.\n')
    assert.equal(readFileSync(join(at, 'README.md'), 'utf8').split('\n')[0], `# ${NAME}`)
  },
  'its idea is written down, and it can be played and changed at once': async () => {
    const p = await pictured()
    if (PICTURES) await keepPicture(p, 'empty')
    await page.getByRole('navigation').getByRole('link', { name: 'Idea' }).click()
    await until(async () => (await page.getByLabel('What the game is').inputValue()) === 'A ball of ice that nobody can stop.', 'the idea')
    await page.goto(`${studio.home}/p/${p.id}/part/start`)
    await until(async () => (await drawn(page)) > 5, 'one sees the game', 60_000)
    await shoot(page, 'start-part')
    await page.getByLabel('What should be different?').fill('Twice as fast.')
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    const newest = async () => (await whole(p.id)).versions[0]
    await until(async () => !['making', undefined].includes((await newest())?.state), 'the helper is done', 200_000)
    assert.deepEqual([(await newest()).state, (await newest()).trouble, (await newest()).held], ['new', '', []])
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await newest()).state === 'in' || (await newest()).trouble, 'it goes in', 300_000)
    // The game has a check of its own: in a second the ball rolls so far, and farther is fine.
    assert.equal((await newest()).trouble, '')
    assert.match(readFileSync(join(games, 'ice-ball-1-2/game/game.blood'), 'utf8'), /SPEED: f32 = 8\.0/)
  },
  'a second one with this name is refused beside the button, which then works again': async () => {
    await choose('Empty floor', NAME.toUpperCase())
    await page.getByRole('alert').getByText('You have a game called').waitFor()
    forgive('422')
    await soundFor(page, 'A name that is taken')
    await shoot(page, 'start-taken')
    assert.equal(await page.getByRole('button', { name: 'Start it' }).isEnabled(), true)
  },
  ...Object.fromEntries(
    Object.entries(OFFERS).map(([offer, { name, id, parts }]) => [
      `"${offer}" is a whole game with pictures`,
      async () => {
        await choose(offer, name)
        await page.getByRole('heading', { name, level: 1 }).waitFor()
        const p = await pictured()
        assert.deepEqual(p.parts.map((one) => one.name), parts)
        await shoot(page, `start-${id}`)
        if (PICTURES) await keepPicture(p, id)
      },
    ]),
  ),
  'it has the same files as the engine itself gives a new game': async () => {
    const [ours, theirs] = [list(join(games, 'three-embers')), list(game())]
    assert.deepEqual(ours.filter((line) => !theirs.includes(line)).map((line) => line.split('\t')[1]), ['README.md'], 'only its name is ours')
    assert.deepEqual(ours.map((line) => line.split('\t')[1]), theirs.map((line) => line.split('\t')[1]))
  },
  ...Object.fromEntries(
    [['while its files are written', ' commit-tree '], ['when it is there and the studio does not know it yet', `${games}/after-dark/.git ls-tree `]].map(([when, words], i) => [
      `the power goes ${when}, and then it is there once`,
      async () => {
        const name = ['Before dawn', 'After dark'][i]
        const at = join(games, ['before-dawn', 'after-dark'][i])
        writeFileSync(pause, words)
        await choose('Empty floor', name)
        await until(() => existsSync(`${pause}.here`), 'the moment comes', 60_000)
        await sleep(100)
        const waits = Number(readFileSync(`${pause}.here`, 'utf8'))
        assert.equal(existsSync(at), i === 1)
        const { data, port } = studio
        await page.goto('about:blank')
        await studio.stop('SIGKILL')
        process.kill(waits, 'SIGKILL')
        for (const file of [pause, `${pause}.here`]) rmSync(file)
        studio = await until(() => start({ data, port, env }).catch((e) => (e.message.includes('is in use') ? undefined : Promise.reject(e))), 'it starts again', 60_000)
        await page.goto(studio.home)
        await page.getByRole('link', { name: new RegExp(`^${name}`) }).click()
        await page.locator('.cards').getByRole('link', { name: /^The whole game/ }).waitFor()
        await page.getByText(at).waitFor()
        assert.deepEqual(readdirSync(games).filter((one) => one.includes(name.toLowerCase().replace(' ', '-'))), [at.split('/').at(-1)])
        assert.equal(git(at, 'log', '--format=%s'), 'A new game')
        git(at, 'fsck', '--no-dangling')
        await forgetIt()
      },
    ]),
  ),
  'when it cannot be made the page says why, and tries again': async () => {
    rmSync(games, { recursive: true })
    writeFileSync(games, 'No folder.')
    await choose('Empty floor', 'Snow')
    await page.getByRole('alert').getByText(`The folder ${games} cannot be made.`).waitFor()
    await soundFor(page, 'A game that could not be made')
    await shoot(page, 'start-wrong')
    rmSync(games)
    await page.getByRole('button', { name: 'Try again' }).click()
    await page.locator('.cards').getByRole('link', { name: /^The whole game/ }).waitFor()
    assert.deepEqual(readdirSync(games), ['snow'])
  },
  'a server that builds nothing makes it too, from the engine at its address': async () => {
    await page.goto('about:blank')
    await studio.stop()
    const place = folder('server')
    studio = await start({ mode: 'serve', env: { BUILDS: 'computer', FENCE: 'off', ENGINES: join(place, 'engines'), WORK: join(place, 'work'), LOOK_IN: undefined } })
    page = await visit({ width: 390, height: 844, dark: false })
    const { cookies, headers } = await signIn({ near: studio.home, said: studio.said })
    await page.context().addCookies(cookies)
    await choose('Adventure', 'Three Embers')
    await page.locator('.cards').getByRole('link', { name: /^Stairs/ }).waitFor({ timeout: 120_000 })
    await soundFor(page, 'A new game on a server')
    await shoot(page, 'start-server')
    const { folder: at } = await ask({ home: studio.home, headers }, 'GET', `/projects/${idHere()}`)
    assert.equal(at, join(place, 'work/projects', idHere(), 'game'))
    const theirs = list(game())
    assert.deepEqual(list(at).filter((line) => !theirs.includes(line)).map((line) => line.split('\t')[1]), ['README.md'])
  },
})

/** Keeps the picture of the first part for the page. */
async function keepPicture(p, id) {
  const { picture } = p.portraits.find((one) => one.part === p.parts[0].id)
  const small = await page.evaluate(async (at) => {
    const image = await createImageBitmap(await (await fetch(at)).blob())
    const canvas = new OffscreenCanvas(480, 270)
    canvas.getContext('2d').drawImage(image, 0, 0, 480, 270)
    return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality: 0.8 })).arrayBuffer())]
  }, `/pictures/${picture}`)
  writeFileSync(join(root, `web/src/games/${id}.webp`), Buffer.from(small))
}
