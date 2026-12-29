// See finished.sh. `--in FOLDER` looks at another copy of the repository: its test does that.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const { argv } = process
const look = argv.includes('--look')
const root = argv.includes('--in') ? argv[argv.indexOf('--in') + 1] : dirname(import.meta.dirname)
const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : undefined)
const git = (...words) => execFileSync('git', ['-C', root, ...words], { encoding: 'utf8' }).trim()
const commit = git('rev-parse', 'HEAD')
const changed = git('status', '--porcelain') !== ''

/** The walks that passed on this commit. */
const known = JSON.parse(read('dist/finished.json') ?? '{}')
const passed = known.commit === commit && !changed ? known.passed : []

/** Why a walk does not count, or nothing when it passed. */
function walk(words) {
  const [name, ...more] = words.split(' ')
  if (!existsSync(join(root, 'tools/try', name))) return `there is no tools/try/${name} yet`
  if (passed.includes(words)) return ''
  if (look) return `${words} has not run on this commit`
  console.error(`     ${words} ...`)
  const { status, stdout } = spawnSync('node', ['--no-warnings', join(root, 'tools/try', name), ...more], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9 })
  if (status !== 0) return `${words}: ${stdout.split('\n').find((line) => line.startsWith('BAD')) ?? `it ended with ${status}`}`
  passed.push(words)
  mkdirSync(join(root, 'dist'), { recursive: true })
  if (!changed) writeFileSync(join(root, 'dist/finished.json'), JSON.stringify({ commit, passed }))
  return ''
}
const walks = (...all) => all.map(walk).filter(Boolean).join('; ')

function rows() {
  const all = (read('docs/state.md') ?? '').split('\n').filter((line) => /^\| \d+\.\d+ \|/.test(line)).map((line) => line.split(' | '))
  const open = all.filter((row) => !row.at(-1).startsWith('**proven**')).map((row) => row[0].slice(2))
  if (all.length === 0) return 'docs/state.md has no rows'
  // A row says that it was proven once. Its walk says whether that is still true. What needs a login stays with people.
  const proofs = all.filter((row) => row.at(-1).startsWith('**proven**') && !row[2].includes('by hand')).flatMap((row) => [...row[2].matchAll(/`node tools\/try\/([^`]+)`/g)].map((one) => one[1]))
  return [open.length ? `${all.length - open.length} of ${all.length} are proven. Not yet: ${open.join(', ')}` : '', walks(...new Set(proofs))].filter(Boolean).join('; ')
}

/** Each line of the table says: threat | answer | test | what is open. */
function threats() {
  const lines = (read('SECURITY.md') ?? '').split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| ---')).slice(1)
  if (lines.length === 0) return 'there is no SECURITY.md with threats yet'
  const faults = []
  for (const line of lines) {
    const [threat, , test = '', open = ''] = line.slice(2, -2).split(' | ')
    if (!/^(nothing|minor)/.test(open)) faults.push(`open: ${threat}`)
    const names = [...test.matchAll(/`([^`]+\.mjs[^`]*)`/g)].map((one) => one[1])
    if (names.length === 0 && !test.includes('blood test')) faults.push(`no test: ${threat}`)
    faults.push(walks(...names))
  }
  return faults.filter(Boolean).join('; ')
}

const POINTS = [
  [1, 'Every row of the state is proven', rows],
  [2, 'The whole way of a game works', () => walks('whole-game.mjs --image')],
  [3, 'The whole way of a video works', () => walks('whole-video.mjs --image')],
  [4, 'Agents stay on their task', () => walks('fence.mjs', 'fence.mjs --image')],
  [5, 'Nothing gets lost', () => walks('kill.mjs --image', 'backup.mjs --image')],
  [6, 'It is fast enough', () => walks('speed.mjs --image')],
  [7, 'It is safe on the internet', threats],
  [8, 'It works for everybody who comes', () => walks('everybody.mjs')],
  [9, 'It survives a day', () => walks('day.mjs --image')],
  [11, 'It takes another name', () => walks('name.mjs --image')],
]

if (changed) console.log('Some files are not committed, so nothing is remembered.')
const say = (state, number, name, why) => console.log(`${state.padEnd(4)} ${String(number).padStart(2)}  ${name}${why ? `: ${why}` : ''}`)
let open = 0
for (const [number, name, why] of POINTS) {
  const fault = why()
  if (fault) open += 1
  say(fault ? 'no' : 'yes', number, name, fault)
  if (number === 9) say('ask', 10, 'The owner likes it', existsSync(join(root, 'docs/verdict.md')) ? 'docs/verdict.md says what the owner thinks' : 'the owner has not said so in docs/verdict.md')
}
console.log(open ? `${open} of ${POINTS.length} are open.` : 'All of it holds on this commit. Only the owner can say number 10.')
process.exit(open ? 1 : 0)
