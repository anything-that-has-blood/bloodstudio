// A small public game to try things with: the recipe "adventure" of bloodbit, made once and then copied for each walk.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { folder } from './kit.mjs'

const FROM = 'https://github.com/anything-that-has-blood/bloodbit.git'
/** The commit of bloodbit that the game uses. It needs `tools/bit web --try`. */
export const ENGINE = 'cae690089027d8a46f6d4c3d7d057b002f45047d'

export const kept = process.env.TRY_CACHE ?? join(homedir(), '.cache/studio-try')
/** Engines that are ready, for all walks. The first walk makes them. */
export const engines = join(kept, 'engines')

export const git = (at, ...words) =>
  execFileSync('git', ['-C', at, ...words], {
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'protocol.file.allow', GIT_CONFIG_VALUE_0: 'always' },
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

const make = () => {
  const ready = join(kept, `game-${ENGINE.slice(0, 7)}`)
  if (existsSync(ready)) return ready
  mkdirSync(kept, { recursive: true })
  const [engine, half] = [join(kept, 'bloodbit'), `${ready}.half`]
  for (const old of [engine, half]) rmSync(old, { recursive: true, force: true })
  mkdirSync(engine)
  git(engine, 'init', '-q')
  git(engine, 'fetch', '-q', '--depth', '1', process.env.BLOODBIT ?? FROM, ENGINE)
  git(engine, 'checkout', '-q', 'FETCH_HEAD')
  // The installed Blood may be much newer than this engine, and then refuses it unless it is told that this is meant.
  const blood = /toolchain: "(.*)"/.exec(readFileSync(join(engine, 'workspace.blood'), 'utf8'))?.[1] ?? ''
  execFileSync('sh', ['tools/new.sh', half, 'adventure'], {
    cwd: engine,
    env: { ...process.env, BLOOD_TOOLCHAIN: blood, BLOODBIT_FROM: engine, BLOODBIT_VERSION: '', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'protocol.file.allow', GIT_CONFIG_VALUE_0: 'always' },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  const modules = join(half, '.gitmodules')
  writeFileSync(modules, readFileSync(modules, 'utf8').replace(engine, FROM))
  git(half, 'add', '-A')
  git(half, '-c', 'user.name=Try', '-c', 'user.email=try@localhost', 'commit', '-q', '-m', 'A new game')
  const plain = `${half}.plain`
  rmSync(plain, { recursive: true, force: true })
  git(kept, 'clone', '-q', half, plain)
  renameSync(plain, ready)
  for (const old of [engine, half]) rmSync(old, { recursive: true, force: true })
  return ready
}

/** A new copy of the game, as a person has it on their computer. */
export const game = (name = 'three-embers') => {
  const at = join(folder('game'), name)
  git('/', 'clone', '-q', make(), at)
  git(at, 'config', 'user.name', 'Somebody')
  git(at, 'config', 'user.email', 'somebody@localhost')
  return at
}
