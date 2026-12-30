// Row 3.4: a backup of a studio that works, back on an empty server, and a start with the data of an older or a newer version.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { docker, IMAGE, startImage } from './container.mjs'
import { engines } from './game.mjs'
import { folder, program, shoot, start, until, visit, walk } from './kit.mjs'
import { signIn } from './owner.mjs'
import { apart, ask, bring, frameOf, inImage, picture, work } from './part.mjs'

const kept = folder('backup')
const file = join(kept, 'studio.tar.gz')
const cut = join(kept, 'cut.tar.gz')
const HELPER = join(import.meta.dirname, 'scripts/greedy.mjs')
let studio
let page
let game
let before
let mine
let helped
let looks
let id

/** The command for a studio whose data is in `at`: a folder, or a volume of docker. */
const command = (at, words, input) => {
  const [name, args] = inImage
    ? ['docker', ['run', '--rm', '--interactive', '--volume', `${at}:/app/data`, IMAGE, '/app/start.sh', ...words]]
    : [program, [...words, '--data', at]]
  const out = spawnSync(name, args, { input, env: { ...process.env, WORK: work }, maxBuffer: 1e9 })
  return { status: out.status, out: out.stdout, said: out.stderr.toString() + (out.stdout.length < 10_000 ? out.stdout.toString() : '') }
}
const empty = () => {
  if (!inImage) return join(folder('empty'), 'data')
  const name = `studio-try-empty-${Date.now()}`
  docker('volume', 'create', name)
  return name
}
/** All that a person can see of a project, without what differs by itself: when somebody looked, and what works just now. */
const shown = (p) => ({ name: p.name, parts: p.parts, portraits: p.portraits, page: p.page, versions: p.versions.map(({ id, number, part, state, words, trouble, ready, page, picture, steps, held }) => ({ id, number, part, state, words, trouble, ready, page, picture, steps, held })) })
const quiet = async () => until(async () => (await studio.whole()).work.length === 0 && studio.whole(), 'all work is done', 400_000)
const numbers = async (pace) => (await ask(studio, 'POST', `/projects/${id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: String(pace) }], words: `pace ${pace}` })).id
const git = (at, ...words) => (inImage ? studio.inside('git', '-C', at, ...words) : spawnSync('git', ['-C', at, ...words], { encoding: 'utf8' }).stdout.trim())

await walk({
  'a studio in which much has happened': async () => {
    ;({ studio, page, folder: game } = await bring({ script: HELPER }))
    id = studio.id
    const first = await numbers(2.5)
    await quiet()
    await ask(studio, 'POST', `/versions/${first}/put`)
    await quiet()
    mine = await numbers(2.6)
    await quiet()
    helped = (await ask(studio, 'POST', `/projects/${id}/parts/jump/ask`, { from: '', words: 'Higher.', minutes: 20 })).id
    const one = async () => (await studio.whole()).versions.find((v) => v.id === helped)
    await until(async () => (await one()).held.length > 2, 'something is held back', 200_000)
    await ask(studio, 'POST', `/versions/${helped}/stop`)
    before = await quiet()
    const put = before.versions.find((v) => v.id === first)
    assert.deepEqual([put.state, put.trouble], ['in', ''])
    looks = git(game, 'log', '--format=%H %s')
    assert.equal(looks.split('\n').length, 2)
  },
  'a backup is made while the studio works': async () => {
    await numbers(2.7)
    await until(async () => (await studio.whole()).work.some((w) => w.state === 'running'), 'it works')
    if (inImage) {
      const out = spawnSync('docker', ['exec', '--user', 'app', studio.name, './bloodstudio', 'backup', '-'], { maxBuffer: 1e9 })
      assert.equal(out.status, 0, out.stderr.toString())
      writeFileSync(file, out.stdout)
      assert.match(out.stderr.toString(), /1 game/)
    } else {
      const { status, said } = command(studio.data, ['backup', file])
      assert.equal(status, 0, said)
      assert.match(said, /1 game/)
      assert.equal(statSync(file).mode & 0o777, 0o600, 'others can read the backup')
      assert.match(command(studio.data, ['backup', file]).said, /is there already/)
    }
    await quiet()
    assert(statSync(file).size > 1e6)
  },
  'nobody is signed in with what is in it': async () => {
    const out = join(kept, 'open')
    mkdirSync(out)
    spawnSync('tar', ['-xzf', file, '-C', out])
    const db = new DatabaseSync(join(out, 'studio.db'))
    assert.deepEqual(['sessions', 'passes'].map((table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n), [0, 0])
    db.close()
    assert(!existsSync(join(out, 'work')) && !existsSync(join(out, 'owner')))
  },
  'it never goes over data that is there': async () => {
    const { status, said } = inImage ? { status: 1, said: command(studio.volume, ['restore', '-'], readFileSync(file)).said } : command(studio.data, ['restore', file])
    assert.notEqual(status, 0)
    assert.match(said, /There is a studio in .* already/)
    assert.equal((await quiet()).versions.length, before.versions.length + 1)
  },
  'one that was cut off leaves nothing behind': async () => {
    const whole = readFileSync(file)
    writeFileSync(cut, whole.subarray(0, whole.length / 2))
    const at = empty()
    const { status, said } = inImage ? command(at, ['restore', '-'], readFileSync(cut)) : command(at, ['restore', cut])
    assert.notEqual(status, 0)
    assert.match(said, /damaged/)
    const left = inImage ? docker('run', '--rm', '--entrypoint', 'sh', '--volume', `${at}:/d`, IMAGE, '-c', 'ls /d; ls /d/work 2>/dev/null || true') : existsSync(at) ? spawnSync('ls', ['-R', at], { encoding: 'utf8' }).stdout : ''
    assert.doesNotMatch(left, /studio\.db|pages|pictures|games|projects/)
    if (inImage) docker('volume', 'rm', at)
  },
  'on an empty server the projects are the same': async () => {
    const { headers, env } = studio
    await page.context().close()
    await studio.stop()
    // The walks share the folder in which they build, and one before this may have left its game there.
    if (!inImage) for (const old of [game, join(work, 'projects', id, 'game')]) rmSync(old, { recursive: true, force: true })
    const at = empty()
    const { status, said } = inImage ? command(at, ['restore', '-'], readFileSync(file)) : command(at, ['restore', file])
    assert.equal(status, 0, said)
    if (inImage) {
      studio = await startImage({ volume: at })
      const owner = await signIn({ near: studio.home, said: () => '' })
      studio.headers = owner.headers
      page = await visit()
      await page.context().addCookies(owner.cookies)
      assert.notEqual((await fetch(`${studio.home}/api/workspaces/home/projects`, { headers })).status, 200, 'an old session opens the new server')
    } else {
      studio = await start({ data: at, env: { ENGINES: engines, WORK: work, HELPER: env.HELPER } })
      page = await visit()
    }
    studio.whole = () => ask(studio, 'GET', `/projects/${id}`)
    const now = await quiet()
    const known = new Set(before.versions.map((v) => v.id))
    assert.deepEqual(shown({ ...now, versions: now.versions.filter((v) => known.has(v.id)) }), shown(before))
    // The one that was being made when somebody took the backup is made now.
    const late = now.versions.find((v) => !known.has(v.id))
    assert(late.ready && late.picture && !late.trouble, JSON.stringify(late))
    game = now.folder
    assert.equal(git(game, 'log', '--format=%H %s'), looks)
    assert.equal(git(game, 'status', '--porcelain'), '')
    await page.goto(`${studio.home}/p/${id}/part/stairs`)
    await until(() => frameOf(page), 'the game opens')
    const dark = await picture(page)
    await until(async () => apart(dark, await picture(page)) > 0.5, 'the game moves', 120_000)
    await shoot(page, 'backup')
  },
  'and the work goes on there': async () => {
    const [held] = (await studio.whole()).versions.find((v) => v.id === helped).held.filter((h) => h.what === 'a new file')
    await ask(studio, 'POST', `/held/${held.id}`, { allow: true })
    await ask(studio, 'POST', `/versions/${mine}/put`)
    const p = await quiet()
    assert.deepEqual(p.versions.filter((v) => [mine, helped].includes(v.id)).map((v) => v.trouble), ['', ''])
    assert.equal(p.versions.find((v) => v.id === mine).state, 'in')
    assert.equal(git(game, 'log', '--format=%s').split('\n').length, 3)
  },
  'data of an older version is copied and then used, and data of a newer one stays as it is': async () => {
    const text = readFileSync(join(import.meta.dirname, '../../server/schema.blood'), 'utf8')
    const first = text.match(/version: 1, .*? up: r#"([^]*?)"#/)[1]
    const old = folder('old')
    const db = new DatabaseSync(join(old, 'studio.db'))
    db.exec(`CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL); ${first}`)
    db.prepare("INSERT INTO schema_migrations VALUES (1, 'projects', ?)").run(createHash('sha256').update(first).digest('hex'))
    db.exec("INSERT INTO projects VALUES ('oldoldoldold', 'An old boat', 'game', '/nowhere', 1, 1)")
    db.close()
    const fill = (volume) => docker('run', '--rm', '--user', 'root', '--entrypoint', 'sh', '--volume', `${volume}:/to`, '--volume', `${old}:/from:ro`, IMAGE, '-c', 'cp -r /from/. /to/ && chown -R app /to')
    const next = inImage ? await startImage({ fill }) : await start({ data: old })
    if (inImage) next.headers = (await signIn({ near: next.home, said: next.said })).headers
    assert.deepEqual((await ask(next, 'GET', '/workspaces/home/projects')).map((p) => p.name), ['An old boat'])
    assert.equal(inImage ? next.inside('ls', '/app/data/backups') : spawnSync('ls', [join(old, 'backups')], { encoding: 'utf8' }).stdout.trim(), 'studio-1.db')
    await next.stop()
    const late = new DatabaseSync(join(old, 'studio.db'))
    late.exec("INSERT INTO schema_migrations VALUES (99, 'from tomorrow', '')")
    late.close()
    await assert.rejects(inImage ? startImage({ fill }) : start({ data: old }), /a newer studio has changed the data/)
  },
})
