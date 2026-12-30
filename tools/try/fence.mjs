// Row 1.6: what a helper changes without being asked is held back. The person lets it in, or not.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { docker } from './container.mjs'
import { git } from './game.mjs'
import { folder as newFolder, shoot, sleep, soundFor, until, walk } from './kit.mjs'
import { ask, bring, inImage } from './part.mjs'

/** A name and words that would do something if the page took them as HTML. */
const CODE = '<img src=x onerror=caught()>'
const NOTES = `notes ${CODE}.txt`
let studio
let page
let folder
const made = (id, file) => (inImage ? studio.inside('git', '-C', folder, 'show', `refs/studio/${id}:${file}`) : git(folder, 'show', `refs/studio/${id}:${file}`))
const newest = async () => (await studio.whole()).versions[0]
/** On a server the kernel keeps a helper in. On the computer of a person it is a program of that person, as Claude Code is without us. */
const onServer = (steps) => (inImage ? steps : {})
/** The processes that watch the helpers of this studio. */
const watchers = () =>
  readdirSync('/proc').filter((id) => {
    if (!/^\d+$/.test(id)) return false
    try {
      const has = readFileSync(`/proc/${id}/environ`, 'utf8').split('\0')
      return has.includes('LANE=helper') && has.some((one) => one.startsWith('SERVER=') && one.endsWith(`:${studio.port}`)) && readFileSync(`/proc/${id}/cmdline`, 'utf8').split('\0')[1] === 'runner'
    } catch {
      return false
    }
  })
const heard = []
const begin = async () => {
  await page.goto(`${studio.at}/part/jump/game`)
  await page.getByLabel('What should be different?').fill('Higher.')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByText(/It began to change LIMIT in game\/game\.blood/).waitFor({ timeout: 90_000 })
}

await walk({
  'more than the part is held back, and the person sees it': async () => {
    ;({ studio, page, folder } = await bring({ script: join(import.meta.dirname, 'scripts/greedy.mjs') }))
    await begin()
    const held = page.getByRole('region', { name: 'Held back' })
    for (const file of ['README.md', 'game/game_tests.blood', NOTES]) await held.getByText(file).waitFor()
    await soundFor(page, 'Held back')
    await shoot(page, 'fence-held')
    const v = await newest()
    assert.equal(v.held.length, 4, 'the same thing twice is one question')
    assert.match(made(v.id, 'game/game.blood'), /JUMP: f32 = 1\.5/)
    assert.match(made(v.id, 'game/game.blood'), /LIMIT: f32 = 75\.0/)
  },
  'names and words of a helper are only ever text': async () => {
    await page.getByText(`the time limit too. ${CODE}`).first().waitFor()
    assert.equal(await page.locator('img[src=x]').count(), 0)
  },
  'let in while the helper works, it is there at once': async () => {
    const row = page.getByRole('region', { name: 'Held back' }).locator('.row', { hasText: 'LIMIT' }).first()
    await row.getByRole('button', { name: 'Allow it' }).click()
    await page.getByText('Thank you, the time limit is 500 s now.').first().waitFor({ timeout: 90_000 })
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 60_000 })
    const v = await newest()
    assert.match(made(v.id, 'game/game.blood'), /LIMIT: f32 = 500\.0/)
    assert.doesNotMatch(made(v.id, 'README.md'), /All new/)
  },
  'kept out, it stays out, and the helper goes on with its task': async () => {
    const page2 = page.getByRole('region', { name: 'Held back' })
    await page2.locator('.row', { hasText: 'README.md' }).first().getByRole('button', { name: 'Keep it out' }).click()
    await page2.getByText('README.md').waitFor({ state: 'detached' })
    await page2.getByRole('button', { name: '2 changes were decided' }).click()
    await page2.getByText(/Kept out: README\.md/).waitFor()
  },
  'let in afterwards, it becomes a part of the version': async () => {
    const before = await newest()
    const row = page.getByRole('region', { name: 'Held back' }).locator('.row', { hasText: NOTES }).first()
    await row.getByRole('button', { name: 'Allow it' }).click()
    let left
    await until(async () => (left = (await studio.whole()).work).length === 0, 'the change comes back', 60_000).catch((e) => assert.fail(`${e.message}, still at work: ${JSON.stringify(left)}`))
    assert.equal((await newest()).trouble, '')
    assert.equal(made(before.id, NOTES), 'Mine.')
    assert.match(made(before.id, 'game/game.blood'), /LIMIT: f32 = 500\.0/)
    await shoot(page, 'fence-after')
  },
  'the folder of the person never had any of it': async () => {
    const there = (...words) => (inImage ? studio.inside('git', '-C', folder, ...words) : git(folder, ...words))
    assert.equal(there('status', '--short'), '')
    assert.equal(there('log', '--oneline').split('\n').length, 1)
  },
  ...(inImage
    ? {}
    : {
        'let in just when the helper tries it again, the newer change counts': async () => {
          await page.context().close()
          await studio.stop()
          const go = join(newFolder('again'), 'go')
          ;({ studio, page, folder } = await bring({ script: `${join(import.meta.dirname, 'scripts/again.mjs')} ${go}` }))
          await begin()
          const ids = watchers().map(Number)
          assert.equal(ids.length, 2, 'there is room for two helpers')
          for (const id of ids) process.kill(id, 'SIGSTOP')
          try {
            await page.getByRole('region', { name: 'Held back' }).locator('.row', { hasText: 'LIMIT' }).first().getByRole('button', { name: 'Allow it' }).click()
            await page.getByRole('button', { name: 'One change was decided' }).waitFor()
            writeFileSync(go, '')
            await until(() => existsSync(`${go}.done`), 'it tries again')
            await sleep(500)
          } finally {
            for (const id of ids) process.kill(id, 'SIGCONT')
          }
          await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 90_000 })
          await page.getByText('Now it says const LIMIT: f32 = 500.0.').first().waitFor()
          assert.match(made((await newest()).id, 'game/game.blood'), /LIMIT: f32 = 500\.0/)
        },
      }),
  ...onServer({
    'on a server it finds no way out, and the person sees where it wanted to go': async () => {
      await page.context().close()
      await studio.stop()
      const model = createServer((req, res) => {
        heard.push(`${req.url} ${req.headers['x-api-key']}`)
        res.end('hello back')
      }).listen(0, '0.0.0.0')
      await once(model, 'listening')
      ;({ studio, page, folder } = await bring({
        script: join(import.meta.dirname, 'scripts/escape.mjs'),
        env: { ANTHROPIC_API_KEY: 'real-key', ANTHROPIC_BASE_URL: `http://model.example:${model.address().port}` },
        words: ['--add-host', 'model.example:host-gateway'],
      }))
      await page.goto(`${studio.at}/part/jump/game`)
      await page.getByLabel('What should be different?').fill('Higher.')
      await page.getByRole('button', { name: 'Ask', exact: true }).click()
      await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 300_000 })
      const told = studio.asRoot('sh', '-c', 'cat /app/data/work/seats/work*/tmp/told.txt')
      console.log(told)
      assert.doesNotMatch(told, /^OUT/m)
      assert.match(told, /good: GitHub answers/)
      await page.getByText('There is no way out.').first().waitFor()
      const held = page.getByRole('region', { name: 'Held back' })
      for (const place of ['example.com', '169.254.169.254']) await held.getByText(place, { exact: true }).waitFor()
      await soundFor(page, 'Not let out')
      await shoot(page, 'fence-places')
    },
    'the key of the model is added outside, and the ticket ends with the job': async () => {
      assert.deepEqual([...new Set(heard)], ['/v1/messages real-key'])
      assert.doesNotMatch(studio.said(), /real-key/)
      const ticket = studio.asRoot('sh', '-c', 'cat /app/data/work/seats/work*/tmp/ticket').trim()
      assert.match(ticket, /^[0-9a-f]{32}$/)
      const again = studio.inside('curl', '-sS', '-H', `x-api-key: ${ticket}`, '-d', '{}', 'http://127.0.0.1:8099/anthropic/v1/messages')
      assert.match(again, /does not count/)
    },
    'nothing that it started is left, and the browser and the builds are kept in too': async () => {
      const stays = () => studio.asRoot('sh', '-c', 'cat /app/data/work/seats/work*/tmp/stays | wc -l')
      const before = stays()
      await sleep(1500)
      assert.equal(stays(), before, 'somebody still writes')
      const users = docker('top', studio.name, '-eo', 'pid,uid,args').split('\n').slice(1)
      assert(!users.some((l) => /^\s*\d+\s+0\s/.test(l)), users.join('\n'))
      for (const user of ['work1', 'eyes1']) {
        const got = studio.asRoot('sh', '-c', `setpriv --reuid=${user} --regid=${user} --clear-groups curl -sS --max-time 5 https://1.1.1.1/ 2>&1 || true`)
        assert.match(got, /refused|Could not connect|Failed to connect/i)
      }
    },
    'what builds of another workspace left behind is gone before one begins here': async () => {
      const seats = '/app/data/work/seats'
      assert.match(studio.asRoot('sh', '-c', `cat ${seats}/work*.of`), /^home/)
      studio.asRoot('sh', '-c', `for u in 1 2 3 4; do h=${seats}/work$u; [ -d $h/tmp ] || continue; echo secret > $h/tmp/left; chown work$u:work$u $h/tmp/left; printf another > $h.of; done`)
      const left = () => studio.asRoot('sh', '-c', `cd ${seats}; for u in work*.of; do echo "$(cat $u) $(ls \${u%.of}/tmp/left 2>/dev/null)"; done`).split('\n')
      assert(left().every((l) => l.startsWith('another ')), left().join('\n'))
      const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'pace 3' })
      await until(async () => (await studio.whole()).versions.find((v) => v.id === id)?.ready, 'it is built', 300_000)
      const now = left().filter((l) => l.startsWith('home'))
      assert(now.length > 0, left().join('\n'))
      for (const one of now) assert.equal(one.trim(), 'home', 'it is still there')
    },
  }),
})
