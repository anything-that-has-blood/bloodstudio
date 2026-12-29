// Row 0.4: `tools/finished.sh` says yes only for what passed on this very commit.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { git } from './game.mjs'
import { folder, walk } from './kit.mjs'

const root = join(import.meta.dirname, '../..')
const copy = folder('finished')
const ask = (...more) => {
  const { stdout, status } = spawnSync('sh', [join(root, 'tools/finished.sh'), '--in', copy, ...more], { encoding: 'utf8' })
  return { stdout, status, line: (number) => stdout.split('\n').find((line) => new RegExp(`^(yes|no|ask) +${number} `).test(line)) ?? '' }
}
const write = (path, text) => { mkdirSync(join(copy, path, '..'), { recursive: true }); writeFileSync(join(copy, path), text) }
const commit = () => { git(copy, 'add', '-A'); git(copy, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'one') }
const WALKS = ['whole-game', 'whole-video', 'fence', 'kill', 'backup', 'speed', 'everybody', 'day', 'name']
const COUNT = `import { appendFileSync } from 'node:fs'\nappendFileSync('ran.txt', process.argv[1] + '\\n')\n`
const ran = () => readFileSync(join(copy, 'ran.txt'), 'utf8').split('\n').length - 1

await walk({
  'an empty repository has eleven points, and none holds': async () => {
    git(copy, 'init', '-q')
    write('.gitignore', 'dist\nran.txt\n')
    commit()
    const { stdout, status } = ask()
    assert.equal(status, 1)
    assert.equal(stdout.split('\n').filter((line) => /^no /.test(line)).length, 10)
    assert.match(stdout, /^ask +10 /m)
  },
  'a row that is not proven, a walk that fails and a threat without a test are named': async () => {
    write('docs/state.md', '| Row | What | Proof | State |\n| 1.1 | A | `node tools/try/kill.mjs` | **proven** today |\n| 1.2 | B | `b` | **built** |\n')
    write('SECURITY.md', '| Threat | Answer | Test | Open |\n| --- | --- | --- | --- |\n| A thief | A lock | none | nothing |\n| Rain | A roof | `name.mjs` | the roof leaks |\n')
    for (const name of WALKS) write(`tools/try/${name}.mjs`, COUNT)
    write('tools/try/kill.mjs', "console.log('BAD  the power goes')\nprocess.exit(1)\n")
    commit()
    const { line } = ask()
    assert.match(line(1), /^no .*1 of 2 are proven. Not yet: 1\.2; kill\.mjs: BAD {2}the power goes/)
    assert.match(line(5), /^no .*BAD {2}the power goes/)
    assert.match(line(7), /^no .*no test: A thief; open: Rain/)
    assert.match(line(8), /^yes/)
  },
  'when all holds it says so, and does not run it twice on the same commit': async () => {
    write('docs/state.md', '| 1.1 | A | `a` | **proven** today |\n')
    write('SECURITY.md', '| Threat | Answer | Test | Open |\n| --- | --- | --- | --- |\n| Rain | A roof | `name.mjs --image` | minor: it is loud |\n')
    write('tools/try/kill.mjs', COUNT)
    commit()
    assert.equal(ask().status, 0)
    const before = ran()
    assert.equal(ask('--look').status, 0)
    assert.equal(ran(), before)
  },
  'a change that is not committed, or another commit, needs all of it again': async () => {
    appendFileSync(join(copy, 'docs/state.md'), '\n')
    assert.match(ask('--look').line(8), /^no .*has not run on this commit/)
    commit()
    assert.match(ask('--look').line(8), /^no .*has not run on this commit/)
  },
})
