// Row 3.7: the studio says in time that its disk gets full, and keeps nothing there that nobody needs.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { folder, forgive, shoot, soundFor, start, until, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

const work = folder('room')
const cache = folder('room-cache')
const tools = folder('tools')
const GB = 1_000_000
/** A disk of which the walk says how full it is. */
const free = (gb) => writeFileSync(join(tools, 'free'), String(Math.round(gb * GB * 1.024 ** -1)))
free(50)
writeFileSync(join(tools, 'df'), `#!/bin/sh\necho 'Filesystem 1024-blocks Used Available Capacity Mounted on'\necho "/dev/a disk 100000000 1 $(cat '${tools}/free') 1% /some where"\n`)
chmodSync(join(tools, 'df'), 0o755)
const env = { PATH: `${tools}:${process.env.PATH}`, WORK: work, XDG_CACHE_HOME: cache }

let studio
let page
const old = (path, days) => utimesSync(path, Date.now() / 1000 - days * 86_400, Date.now() / 1000 - days * 86_400)
/** What a copy of a project leaves on the disk, and what Blood built for it. */
const copy = (project, n, days) => {
  const at = join(work, 'projects', project, `slot-${n}`)
  mkdirSync(at, { recursive: true })
  writeFileSync(join(at, 'game.blood'), 'x')
  for (const end of ['index', 'engine', 'warm']) writeFileSync(`${at}.${end}`, 'x')
  old(`${at}.index`, days)
  const built = join(cache, 'blood/v1/ws', `${project}${n}`)
  mkdirSync(built, { recursive: true })
  writeFileSync(join(built, 'origin'), JSON.stringify({ version: 1, physical_path: at }))
  return { at, built }
}
const all = {}

await walk({
  'what nobody needs is cleared, and nothing else': async () => {
    ;({ studio, page } = await bring({ env, script: join(import.meta.dirname, 'scripts/steps.mjs') }))
    await studio.stop()
    all.used = copy(studio.id, 1, 2)
    all.unused = copy(studio.id, 2, 20)
    all.other = copy('anotherstudio', 1, 0)
    all.left = copy('leftover', 1, 3)
    // One that ended before its files were there, and one that somebody makes at this moment.
    all.half = copy(studio.id, 3, 0)
    rmSync(`${all.half.at}.index`)
    all.begun = copy(studio.id, 4, 0)
    rmSync(all.begun.at, { recursive: true })
    const holds = spawn('flock', [join(work, 'projects', studio.id, '.slot-4.lock.lock'), 'sleep', '600'], { stdio: 'ignore', detached: true })
    const release = () => process.kill(-holds.pid, 'SIGKILL')
    mkdirSync(join(work, 'projects/leftover/game'))
    // Somebody else on this computer builds with Blood too, and took a folder away.
    all.theirs = join(cache, 'blood/v1/ws/theirs')
    mkdirSync(all.theirs)
    writeFileSync(join(all.theirs, 'origin'), JSON.stringify({ version: 1, physical_path: '/home/somebody/gone' }))
    writeFileSync(join(work, 'parcel-7'), 'x')
    old(join(work, 'parcel-7'), 3)
    const db = new DatabaseSync(join(studio.data, 'studio.db'))
    all.page = db.prepare('SELECT page FROM projects').get().page
    for (const [id, at] of [['oldpage', 0], ['newpage', Date.now()]]) {
      db.prepare("INSERT INTO pages (id, project, tree, program, ready, at) VALUES (?, ?, ?, 'x', 1, ?)").run(id, studio.id, id, at)
      mkdirSync(join(studio.data, 'pages', id))
    }
    db.prepare('UPDATE pages SET at = 0 WHERE id = ?').run(all.page)
    db.close()
    Object.assign(studio, await start({ data: studio.data, port: studio.port, env: studio.env }))
    await until(() => !existsSync(join(studio.data, 'pages/oldpage')) && !existsSync(all.left.built), 'it is cleared', 60_000)
    for (const { at, built } of [all.unused, all.left]) assert(!existsSync(at) && !existsSync(built) && !existsSync(`${at}.index`), at)
    for (const { at, built } of [all.used, all.other]) assert(existsSync(at) && existsSync(built), at)
    assert(existsSync(all.half.at) && existsSync(all.half.built), 'it cleared a copy that only just began')
    assert(existsSync(all.begun.built), 'it cleared what somebody builds')
    assert(existsSync(all.theirs), 'it cleared what is not its own')
    assert(existsSync(join(work, 'projects/leftover/game')), 'it cleared a game')
    assert(!existsSync(join(work, 'parcel-7')))
    release()
    assert(existsSync(join(studio.data, 'pages/newpage')) && existsSync(join(studio.data, 'pages', all.page)))
  },
  'with little room it says so on each page': async () => {
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').waitFor()
    assert.equal(await page.getByText('nearly full').count(), 0)
    free(2.44)
    await page.getByText(/The disk of the studio is nearly full: 2\.4 GB are left/).waitFor({ timeout: 45_000 })
    await soundFor(page, 'A part with little room')
    await shoot(page, 'room')
  },
  'without room nothing new begins, and it says why': async () => {
    free(0.4)
    await until(async () => (await ask(studio, 'GET', '/state')).room < 1e9, 'it measures again', 40_000)
    await page.getByLabel('What should be different?').fill('Higher.')
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    await page.getByText('The disk of the studio is full, so nothing new can begin.').first().waitFor()
    await assert.rejects(ask(studio, 'POST', '/workspaces/home/projects', { from: '/tmp' }), /disk of the studio is full/)
    forgive('422')
    await shoot(page, 'room-full')
  },
  'a project that is taken off the list leaves nothing but its game': async () => {
    const { folder: game } = await studio.whole()
    await until(async () => (await studio.whole()).work.length === 0, 'it is quiet', 240_000)
    const files = readdirSync(game).length
    // amiss.mjs tries what a page says that still shows it.
    await page.goto(studio.home)
    await ask(studio, 'DELETE', `/projects/${studio.id}`)
    const left = () => (existsSync(join(work, 'projects', studio.id)) ? readdirSync(join(work, 'projects', studio.id)) : [])
    await until(() => left().length === 0, 'its copies are gone', 60_000).catch(() => assert.deepEqual(left(), []))
    assert.equal(readdirSync(join(studio.data, 'pages')).length, 0)
    assert.equal(readdirSync(game).length, files)
    assert(readFileSync(join(game, 'game/game.blood'), 'utf8').length > 100)
    free(50)
    await page.goto(studio.home)
    await until(async () => (await ask(studio, 'GET', '/state')).room > 40e9, 'it measures again', 40_000)
    await page.reload()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    assert.equal(await page.getByText('nearly full').count(), 0)
  },
})
