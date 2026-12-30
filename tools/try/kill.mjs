// Row 3.3: the power goes at the worst moment of each kind of work. After the start the project is as before the work, or as after it, and nothing is lost.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sleep, start, until, walk } from './kit.mjs'
import { ask, bring, inImage } from './part.mjs'

let studio
let folder
let again
const sh = (script) => (inImage ? studio.inside('sh', '-c', script) : execFileSync('sh', ['-c', script], { encoding: 'utf8' }).trim())
const git = (words) => sh(`git -C ${folder} ${words}`)
/** Asks the database behind the back of the studio. */
const sql = (words) => {
  const script = "const db = new (require('node:sqlite').DatabaseSync)(process.argv[1]); console.log(JSON.stringify(db.prepare(process.argv[2]).all())); db.close()"
  const args = ['--no-warnings', '-e', script, inImage ? '/app/data/studio.db' : join(studio.data, 'studio.db'), words]
  return JSON.parse(inImage ? studio.inside('node', ...args) : execFileSync(process.execPath, args, { encoding: 'utf8' }))
}
const whole = () => ask(studio, 'GET', `/projects/${studio.id}`)
const version = async (id) => (await whole()).versions.find((v) => v.id === id)
const quiet = async (ms = 400_000) => until(async () => (await whole()).work.length === 0 && whole(), 'all work is done', ms)

/** `kill -9` of everything at once, and the start after it. */
const power = async () => {
  if (inImage) {
    studio.kill()
    await studio.again()
  } else {
    // All that the studio started has its folder in the environment, also what is in a group of its own.
    for (let round = 0; round < 3; round++) {
      for (const p of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
        try {
          const [env, words] = ['environ', 'cmdline'].map((name) => readFileSync(`/proc/${p}/${name}`, 'utf8'))
          if (env.includes(`DATA=${studio.data}\0`) || words.includes(`\0--data\0${studio.data}\0`)) process.kill(Number(p), 'SIGKILL')
        } catch {}
      }
    }
    await again()
  }
}
/** For what takes only a moment: when it began, or when it is over already. */
const begun = async (kind) => until(async () => !(await whole()).work.some((w) => w.kind === kind && w.state === 'waiting'), `"${kind}" begins`, 200_000)
const running = async (kind) =>
  until(
    async () => {
      const p = await whole()
      assert.equal(p.trouble, '', `while it waits for "${kind}"`)
      return p.work.some((w) => w.kind === kind && w.state === 'running')
    },
    `"${kind}" runs`,
    200_000,
  )

// Git calls these in the folder of the person. Each one waits at the moment that `stop-at` names, so that the power goes exactly then.
const HOOK = `at() { [ "$(cat .git/stop-at 2>/dev/null)" = "$1" ] || return 0; echo > .git/here; sleep 60; }`
const holdStill = () => {
  const write = (path, text) => sh(`cat > ${folder}/.git/${path} <<'END'\n${text}\nEND\nchmod +x ${folder}/.git/${path}`)
  sh(`mkdir -p ${folder}/.git/hooks ${folder}/.git/info`)
  write('hooks/post-index-change', `#!/bin/sh\n${HOOK}\nat index`)
  write('hooks/reference-transaction', `#!/bin/sh\n${HOOK}\ngrep -q refs/heads/ && at "$1"\nexit 0`)
  write('smudge', `#!/bin/sh\n${HOOK}\n[ "$PWD" != ${folder} ] || at file\nexec cat`)
  write('info/attributes', '*.blood filter=wait\n*.json filter=wait')
  git(`config filter.wait.smudge ${folder}/.git/smudge`)
}
const cutAt = async (moment) => {
  await until(() => sh(`test -e ${folder}/.git/here && echo yes || true`) === 'yes', `the moment "${moment}" comes`, 200_000)
  sh(`rm ${folder}/.git/here ${folder}/.git/stop-at`)
  await power()
}
const stopAt = (moment) => sh(`echo ${moment} > ${folder}/.git/stop-at`)

/** What has to hold after each start. */
const sound = async () => {
  assert.equal(git('status --porcelain'), '', 'the folder of the person has halves')
  assert.equal(sh(`find ${folder}/.git -name '*.lock'`), '', 'locks are left')
  git('fsck --no-dangling')
  const p = await whole()
  assert.equal(p.trouble, '')
  assert.equal(sql(`SELECT head FROM projects WHERE id = '${studio.id}'`)[0].head, git('rev-parse HEAD'), 'the studio and the folder say different things')
  assert.equal(sql('PRAGMA integrity_check')[0].integrity_check, 'ok')
  return p
}

let pace = 2.5
const numbers = async () => {
  // Another number each time. Above 3 the game has its own objection: one of its checks fails.
  pace = pace >= 2.8 ? 2.1 : Math.round((pace + 0.1) * 10) / 10
  const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: String(pace) }], words: `pace ${pace}` })
  return id
}
const count = () => Number(git('rev-list --count HEAD'))
const isIn = async (id, before) => {
  await quiet()
  const v = await version(id)
  assert.deepEqual([v.state, v.trouble], ['in', ''])
  assert.equal(count(), before + 1, 'it went in more than once')
  await sound()
}

await walk({
  'while a game comes in': async () => {
    ;({ studio, folder } = await bring({ script: join(import.meta.dirname, 'scripts/unfinished.mjs') }))
    if (!inImage) {
      const { data, port } = studio
      // The system may have given the port to a connection of somebody else for a moment.
      again = () =>
        until(async () => {
          const next = await start({ data, port, env: studio.env }).catch((e) => (e.message.includes('is in use') ? undefined : Promise.reject(e)))
          return next && Object.assign(studio, next)
        }, 'the port is free again', 90_000)
    }
    await ask(studio, 'DELETE', `/projects/${studio.id}`)
    const { id } = await ask(studio, 'POST', '/workspaces/home/projects', { from: folder })
    studio.id = id
    await begun('bring')
    await power()
    for (const kind of ['look', 'warm']) {
      await running(kind)
      await power()
    }
    const p = await quiet()
    assert.equal(p.parts.length, 6)
    assert(p.page && p.parts.every((one) => p.portraits.some((kept) => kept.part === one.id && kept.picture)), `each part has its picture: ${JSON.stringify([p.page, p.portraits, sql('SELECT kind, about, state, trouble, tries, at, beat, runner FROM jobs')])}`)
    await sound()
  },
  'while a version is made from numbers, and its picture is taken': async () => {
    const id = await numbers()
    await begun('numbers')
    await power()
    await running('look')
    await power()
    await quiet()
    const v = await version(id)
    assert(v.ready && v.page && v.picture && !v.trouble, JSON.stringify(v))
    await sound()
  },
  'while a helper works: its last step that builds is kept, and the page says why it ended': async () => {
    const { id } = await ask(studio, 'POST', `/projects/${studio.id}/parts/jump/ask`, { from: '', words: 'Higher.', minutes: 20 })
    await until(async () => (await version(id)).steps.length, 'the first step', 200_000)
    await sleep(700)
    await power()
    await quiet()
    const v = await version(id)
    assert.equal(v.state, 'new')
    assert.match(v.trouble, /The studio stopped while the helper worked/)
    assert.match(git(`show refs/studio/${id}:game/game.blood`), /JUMP: f32 = 1\.5\n/)
    await sound()
    studio.helped = id
  },
  'while a change that was held back comes in': async () => {
    const [held] = (await version(studio.helped)).held
    await ask(studio, 'POST', `/held/${held.id}`, { allow: true })
    await begun('allow')
    await power()
    await quiet()
    assert.equal(git(`show refs/studio/${studio.helped}:notes.txt`), 'Mine.')
    assert.match(git(`show refs/studio/${studio.helped}:game/game.blood`), /JUMP: f32 = 1\.5\n/)
    assert.equal((await version(studio.helped)).trouble, '')
    await sound()
  },
  'while a version goes into the game, during its checks': async () => {
    const before = count()
    await ask(studio, 'POST', `/versions/${studio.helped}/put`)
    await running('put')
    await sleep(1500)
    await power()
    await isIn(studio.helped, before)
  },
  ...Object.fromEntries(
    Object.entries({ file: 'in the middle of the files', index: 'between the files and the history', prepared: 'one moment before it is in', committed: 'one moment after it is in' }).map(([moment, words]) => [
      `while a version goes into the game, ${words}`,
      async () => {
        holdStill()
        const id = await numbers()
        await quiet()
        const before = count()
        stopAt(moment)
        await ask(studio, 'POST', `/versions/${id}/put`)
        await cutAt(moment)
        await isIn(id, before)
      },
    ]),
  ),
  'while the studio writes down what a part is made of': async () => {
    const before = count()
    stopAt('committed')
    await ask(studio, 'PATCH', `/projects/${studio.id}/parts/jump`, { name: 'Leap', owns: (await whole()).parts.find((one) => one.id === 'jump').owns })
    await cutAt('committed')
    const p = await quiet()
    assert.equal(p.parts.find((one) => one.id === 'jump').name, 'Leap')
    assert.equal(count(), before + 1)
    await sound()
  },
  'work of the person that is not in the history yet is safe': async () => {
    sh(`echo 'My own words.' >> ${folder}/README.md`)
    const id = await numbers()
    await quiet()
    stopAt('file')
    await ask(studio, 'POST', `/versions/${id}/put`)
    await cutAt('file')
    await quiet()
    assert.equal((await version(id)).state, 'in')
    assert.equal(git('status --porcelain'), 'M README.md')
    assert.match(sh(`tail -1 ${folder}/README.md`), /My own words/)
    git('checkout README.md')
    await sound()
  },
  'when only the runner ends': async () => {
    const id = await numbers()
    await quiet()
    const before = count()
    await ask(studio, 'POST', `/versions/${id}/put`)
    await running('put')
    sh(`for p in /proc/[0-9]*; do if cat $p/cmdline 2>/dev/null | tr "\\0" " " | grep -q 'bloodstudio runner' && tr '\\0' '\\n' < $p/environ | grep -q '^WORK=${inImage ? '/app/data/work' : studio.env.WORK}$'; then kill -9 \${p#/proc/}; fi; done; true`)
    await isIn(id, before)
  },
  'when the database cannot take all of a result, it takes nothing of it': async () => {
    const id = await numbers()
    await quiet()
    const before = count()
    sql("CREATE TRIGGER broken BEFORE UPDATE ON versions WHEN NEW.state = 'in' BEGIN SELECT RAISE(ABORT, 'no room'); END")
    await ask(studio, 'POST', `/versions/${id}/put`)
    await until(async () => count() === before + 1 || (assert.equal((await version(id)).trouble, ''), false), 'the game has it', 200_000)
    await sleep(2000)
    assert.equal((await version(id)).state, 'going in')
    sql('DROP TRIGGER broken')
    await power()
    await isIn(id, before)
  },
})
