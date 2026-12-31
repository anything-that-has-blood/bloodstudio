// Row 1.1: a game that exists comes in, its parts have pictures, and a person corrects which part is which code.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { engines, game, git } from './game.mjs'
import { shoot, soundFor, start, until, visit, walk } from './kit.mjs'

const folder = game()
// Where Git finds its settings, instead of those of the person who runs this.
const settings = mkdtempSync(join(tmpdir(), 'studio-git-'))
let studio
let page
let home

await walk({
  'a wrong folder is answered with words': async () => {
    studio = await start({ env: { ENGINES: engines, XDG_CONFIG_HOME: settings } })
    page = await visit()
    await page.goto(studio.home)
    await page.getByLabel('Folder or address').fill('/no/such/folder')
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByText('There is no folder /no/such/folder on this computer.').waitFor()
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Take it off the list' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
  },
  'the game comes in with all of its parts': async () => {
    await page.getByLabel('Folder or address').fill(folder)
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByRole('heading', { name: 'Three Embers' }).waitFor()
    home = page.url()
    for (const name of ['Stairs', 'Jump', 'Carry', 'Steps', 'Lost', 'Ranger']) await page.locator('.cards').getByRole('link', { name: new RegExp(`^${name}`) }).waitFor()
    await page.getByText(folder).waitFor()
  },
  'each part has a picture of its own': async () => {
    const seen = await until(
      async () => {
        const all = await page.locator('.cards img').evaluateAll((list) => list.filter((el) => el.complete && el.naturalWidth === 960).map((el) => el.src))
        return all.length === 6 && all
      },
      'pictures',
      240_000,
    )
    assert(new Set(seen).size >= 5, `the parts look the same: ${seen}`)
    // A game that did not draw gives a picture of one colour, which is tiny.
    for (const src of seen) assert((await (await page.request.get(src)).body()).length > 3000, `an empty picture: ${src}`)
    await soundFor(page, 'Overview')
    await shoot(page, 'bring')
  },
  'the same folder is the same project': async () => {
    await page.goto(`${studio.home}/open`)
    await page.getByLabel('Folder or address').fill(`${folder}/`)
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.waitForURL(home)
  },
  'a part says what it is made of': async () => {
    await page.locator('.cards').getByRole('link', { name: /^Jump/ }).click()
    await page.getByRole('heading', { name: 'Jump', level: 1 }).waitFor()
    const made = page.locator('.owns')
    await made.getByText('game/game.blood').waitFor()
    await made.getByText(/JUMP/).waitFor()
    assert.doesNotMatch(await made.innerText(), /EMBERS/)
  },
  'a person corrects it, and the project keeps it': async () => {
    await page.getByRole('button', { name: 'Correct what it is made of' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByLabel('Name').fill('The jump')
    assert(await sheet.getByRole('checkbox', { name: 'JUMP', exact: true }).isChecked())
    await sheet.getByRole('checkbox', { name: 'RUN', exact: true }).check()
    await soundFor(page, 'Correct')
    await shoot(page, 'bring-correct')
    await sheet.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('heading', { name: 'The jump', level: 1 }).waitFor()
    await page.locator('.owns').getByText(/RUN/).waitFor()
    const kept = JSON.parse(readFileSync(join(folder, 'studio.json'), 'utf8'))
    assert.equal(kept.parts.length, 1, 'only what a person said is written down')
    assert(kept.parts[0].owns.includes('game/game.blood#RUN'))
    assert.equal(git(folder, 'status', '--short'), '')
    assert.equal(git(folder, 'log', '-1', '--format=%s'), 'Say what the parts of the game are')
  },
  'looking at the files again keeps it': async () => {
    await page.goto(home)
    await page.getByRole('button', { name: 'Look at the files again' }).click()
    await page.getByText('Looking at the files of the game').waitFor({ state: 'detached' })
    await page.locator('.cards').getByRole('link', { name: /^The jump/ }).waitFor()
  },
  'a private address says how to get in, and opens after a login': async () => {
    // As GitHub does it: without the right name and password nobody hears whether the repository is there.
    const repository = join(mkdtempSync(join(tmpdir(), 'studio-private-')), 'game.git')
    git(folder, 'clone', '--quiet', '--bare', folder, repository)
    git(repository, 'update-server-info')
    let asked = 0
    const closed = createServer((req, res) => {
      asked++
      if (req.headers.authorization !== `Basic ${btoa('you:secret')}`) return res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="GitHub"' }).end()
      try {
        res.end(readFileSync(join(repository, new URL(req.url, 'http://x').pathname.replace('/you/game', ''))))
      } catch {
        res.writeHead(404).end()
      }
    })
    await new Promise((done) => closed.listen(0, '127.0.0.1', done))
    const at = `127.0.0.1:${closed.address().port}`
    await page.goto(`${studio.home}/open`)
    await page.getByLabel('Folder or address').fill(`http://${at}/you/game`)
    await page.getByRole('button', { name: 'Open it' }).click()
    // The pictures of the game before may be in the making, and this waits for its turn.
    await page.getByText('It is private, or the address is wrong.').waitFor({ timeout: 60_000 })
    await page.getByText('gh auth login').waitFor()
    assert.equal(await page.getByText(/fatal|terminal prompts/).count(), 0)
    await shoot(page, 'private')
    const before = asked
    await page.getByRole('button', { name: 'Try again' }).click()
    await until(() => asked > before, 'it asks again')
    await page.getByText('It is private, or the address is wrong.').waitFor()
    // What `git config --global credential.helper store` and one login leave behind.
    mkdirSync(join(settings, 'git'))
    writeFileSync(join(settings, 'git/config'), '[credential]\n\thelper = store\n')
    writeFileSync(join(settings, 'git/credentials'), `http://you:secret@${at.replace(':', '%3a')}\n`, { mode: 0o600 })
    await page.getByRole('button', { name: 'Try again' }).click()
    await page.getByRole('heading', { name: 'Three Embers' }).waitFor({ timeout: 60_000 })
    closed.close()
  },
})
