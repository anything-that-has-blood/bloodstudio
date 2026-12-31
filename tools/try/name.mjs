// Row 0.6: under another name, with another logo and colours, nobody sees ours: on no screen, in no answer, and in no preview of a link.
//
//   node tools/try/name.mjs                    the program, with a game in it
//   node tools/try/name.mjs --image [IMAGE]    the image, without a game: it needs Docker
//
// A new screen gets a step here.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { atEnd, folder, forgive, freePort, program, shoot, sleep, soundFor, start, until, visit, walk } from './kit.mjs'
import { EMAIL, makeFirst } from './owner.mjs'
import { bring } from './part.mjs'

const NAME = 'Paint & "Box"'
const OURS = /bloodstudio/i
/** The one place that may say it: where the program comes from. */
const SOURCE = 'https://github.com/anything-that-has-blood/bloodstudio'
const COLOURS = { light: 'rgb(0, 96, 80)', dark: 'rgb(120, 220, 190)' }

const brand = folder('brand')
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#00a08a"/></svg>'
const COVER = Buffer.from('/9j/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', 'base64')
writeFileSync(join(brand, 'icon.svg'), LOGO)
writeFileSync(join(brand, 'brand.css'), `:root { --accent: ${COLOURS.light}; --on-accent: #ffffff }\n:root[data-look="dark"] { --accent: ${COLOURS.dark}; --on-accent: #04120e }\n`)
for (const [paper, title] of [['privacy', 'What we keep'], ['imprint', 'Who we are']]) writeFileSync(join(brand, `${paper}.html`), `<!doctype html><html lang="en"><title>${title}</title><h1>${title}</h1></html>`)
// A container reads it as another user.
chmodSync(brand, 0o755)

const settings = { NAME, BRAND: brand, CONTACT: 'hello@paint.test' }
const wanted = process.argv.indexOf('--image')
const image = wanted < 0 ? undefined : (process.argv[wanted + 1] ?? 'bloodstudio')
const box = `studio-name-${process.pid}`

const startImage = async () => {
  const port = await freePort()
  const home = `http://localhost:${port}`
  atEnd(() => {
    spawnSync('docker', ['rm', '--force', '--volumes', box])
  })
  const env = Object.entries({ ...settings, BRAND: '/brand', ORIGIN: home }).flatMap(([key, value]) => ['--env', `${key}=${value}`])
  execFileSync('docker', ['run', '--detach', '--name', box, '--publish', `127.0.0.1:${port}:8090`, '--volume', `${brand}:/brand:ro`, ...env, image], { stdio: ['ignore', 'pipe', 'inherit'] })
  const said = () => {
    const out = spawnSync('docker', ['logs', box], { encoding: 'utf8' })
    return out.stdout + out.stderr
  }
  await until(async () => (await fetch(`${home}/health`).catch(() => undefined))?.ok, 'the image does not start', 60_000)
  return { home, said }
}

let studio
let page
const answers = []

/** Reads everything of a page, also what only a screen reader, a search or a preview gets. */
const nowhere = async (where, at = page) => {
  for (const frame of at.frames()) {
    const all = (await frame.content()).replaceAll(SOURCE, '')
    assert.doesNotMatch(all, OURS, `${where}: ${all.match(/.{0,80}bloodstudio.{0,80}/i)?.[0]}`)
  }
  for (const answer of answers.splice(0)) {
    const { url, text } = await answer
    assert.doesNotMatch(text, OURS, `${where}: the answer of ${url}`)
  }
}

/** The browser never gives the text of an answer whose page was left meanwhile. Nobody saw that one. */
const read = (r) => Promise.race([r.text(), sleep(3000).then(() => '')]).catch(() => '')

const listen = (on) =>
  on.on('response', (r) => {
    if (r.request().isNavigationRequest() || new URL(r.url()).pathname.startsWith('/api/')) answers.push(read(r).then((text) => ({ url: r.url(), text: `${JSON.stringify(r.headers())}${text}` })))
  })

const colourOf = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor)

await walk({
  'who looks without a login sees only the other name': async () => {
    if (image) {
      studio = await startImage()
      page = await visit()
    } else ({ studio, page } = await bring({ mode: 'serve', guest: true, env: settings }))
    listen(page)
    await page.goto(studio.home)
    await page.getByRole('heading', { name: NAME }).waitFor()
    await page.getByText('Nobody has an account yet').waitFor()
    assert.equal(await page.title(), NAME)
    await nowhere('Login')
  },
  'the preview of a link has the other name, and a picture only when there is one': async () => {
    const picture = async () => {
      const html = await (await fetch(studio.home)).text()
      return html.match(/og:image" content="([^"]*)/)?.[1]
    }
    assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), NAME)
    assert.equal(await picture(), undefined, 'it promises a picture that is not there')
    writeFileSync(join(brand, 'cover.jpg'), COVER)
    const cover = await picture()
    assert(cover, 'the picture of the brand is not named')
    assert.deepEqual(Buffer.from(await (await fetch(cover)).arrayBuffer()), COVER)
  },
  'no address of the page itself has our name': async () => {
    for (const path of ['/', '/index.html', '/nothing/here', '/nothing.txt', '/health', '/api/me', '/api/nothing']) {
      const answer = await fetch(studio.home + path)
      assert.doesNotMatch(JSON.stringify([...answer.headers]) + (await answer.text()), OURS, path)
    }
  },
  'the logo is the other one': async () => {
    assert.equal(await (await fetch(`${studio.home}/icon.svg`)).text(), LOGO)
    assert(await page.locator('h1 img').evaluate((el) => el.complete && el.naturalWidth > 0))
  },
  'whoever runs it makes the first account, in the other colours': async () => {
    await page.goto(await until(() => studio.said().match(/http\S+\/welcome\/\S+/)?.[0], 'there is no link in the log'))
    await makeFirst(page)
    assert.equal(await colourOf('.btn.main'), COLOURS.dark)
    await soundFor(page, 'The first account')
    await shoot(page, 'name-login')
    await nowhere('The first account')
    await page.getByRole('button', { name: 'Make it and go in' }).click()
    await page.getByRole('heading', { name: image ? 'Open a game' : 'Projects', level: 1 }).waitFor()
    assert.equal(await page.title(), `${image ? 'Open a game' : 'Projects'} – ${NAME}`)
    await nowhere('The first screen')
    await shoot(page, 'name-projects')
    await page.goto(`${studio.home}/open`)
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    await nowhere('Open a game')
    await page.getByRole('link', { name: 'Start a new game' }).click()
    await page.getByRole('heading', { name: 'What do you want to begin with?' }).waitFor()
    await nowhere('Start a new game')
  },
  'the settings name whoever runs it': async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click()
    await page.getByText('It is there and waits for work').waitFor()
    await page.getByRole('link', { name: 'hello@paint.test' }).waitFor()
    await page.getByRole('link', { name: `The source of ${NAME}` }).waitFor()
    await nowhere('Settings')
    await page.getByRole('button', { name: 'Light' }).click()
    await page.goto(`${studio.home}/open`)
    await page.getByLabel('Folder or address').fill('x')
    await until(async () => (await colourOf('.btn.main')) === COLOURS.light, 'the light colour')
    await soundFor(page, 'The first screen in light')
    await page.goto(`${studio.home}/settings`)
    await page.getByText('It is there and waits for work').waitFor()
    await soundFor(page, 'Settings in light')
    await shoot(page, 'name-settings')
    for (const [text, title] of [['Privacy', 'What we keep'], ['Imprint', 'Who we are']]) {
      const [paper] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: text }).click()])
      await paper.getByRole('heading', { name: title }).waitFor()
      await paper.close()
    }
  },
  'who else is here': async () => {
    await page.goto(`${studio.home}/people`)
    await page.getByRole('heading', { name: 'Invite somebody' }).waitFor()
    await soundFor(page, 'People in light')
    await nowhere('People')
  },
  'an address that does not exist has it neither': async () => {
    await page.goto(`${studio.home}/nothing/here`)
    await page.getByText('There is nothing here.').waitFor()
    await nowhere('Nothing here')
  },
  'a wrong folder is answered without it': async () => {
    await page.goto(`${studio.home}/open`)
    await page.getByLabel('Folder or address').fill('/no/such/folder')
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByText('There is no folder /no/such/folder on this computer.').waitFor()
    await nowhere('A wrong folder')
  },
  ...(image
    ? {}
    : {
        'a game, its lists and what is being made': async () => {
          await page.goto(studio.at)
          await page.getByRole('heading', { name: 'Three Embers' }).waitFor()
          await page.locator('.cards img').first().waitFor()
          await nowhere('Overview')
          await shoot(page, 'name-game')
          for (const to of await page.getByRole('navigation').getByRole('link').evaluateAll((all) => all.map((a) => a.href))) {
            await page.goto(to)
            await page.getByRole('heading', { level: 1 }).waitFor()
            await nowhere(to)
          }
          await page.getByRole('link', { name: 'Play', exact: true }).click()
          await page.getByRole('heading', { level: 1, name: 'Play' }).waitFor()
          await nowhere('Play')
          await page.goto(studio.at)
          await page.getByRole('button', { name: 'New part' }).click()
          await page.getByRole('dialog').getByLabel('Name').waitFor()
          await nowhere('A new part')
        },
        'a part, and what it is made of': async () => {
          await page.goto(`${studio.at}/part/jump`)
          await page.getByText('This part has no sliders.').waitFor({ timeout: 40_000 })
          await nowhere('A part')
          await page.getByRole('button', { name: 'Correct what it is made of' }).click()
          await page.getByRole('dialog').getByLabel('Name').waitFor()
          await nowhere('Correct')
          await shoot(page, 'name-part')
        },
        'a version, two of them beside each other, and one that is not there': async () => {
          await page.goto(`${studio.at}/part/stairs/game`)
          await page.getByRole('slider', { name: 'Pace' }).focus({ timeout: 60_000 })
          await page.keyboard.press('ArrowRight')
          await page.getByRole('button', { name: 'Keep as a version' }).click()
          await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 120_000 })
          await nowhere('A version')
          await page.getByRole('link', { name: 'Compare', exact: true }).click()
          await page.getByRole('cell', { name: 'pace', exact: true }).waitFor({ timeout: 60_000 })
          await nowhere('Two versions')
          await shoot(page, 'name-compare')
          await page.goto(`${studio.at}/part/stairs/nothing`)
          await page.getByText('This version does not exist.').waitFor()
          await nowhere('No version')
        },
      }),
  'the log and the new link do not have it': async () => {
    const link = image
      ? execFileSync('docker', ['exec', '--user', 'app', box, './bloodstudio', 'login', EMAIL], { encoding: 'utf8' })
      : execFileSync(program, ['login', EMAIL, '--data', studio.data], { env: { ...process.env, ORIGIN: studio.home }, encoding: 'utf8' })
    assert.match(link, /\/welcome\//)
    assert.doesNotMatch(studio.said() + link, OURS)
    forgive('ERR_ABORTED')
  },
  'without the settings it has its own name': async () => {
    if (image) return
    const plain = await start()
    const html = await (await fetch(plain.home)).text()
    assert.match(html, /<title>bloodstudio<\/title>/)
    assert.notEqual(await (await fetch(`${plain.home}/icon.svg`)).text(), readFileSync(join(brand, 'icon.svg'), 'utf8'))
  },
})
