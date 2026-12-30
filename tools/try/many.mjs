// A repository that holds more than one game.
import { cpSync, mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENGINE, game, git } from './game.mjs'
import { folder } from './kit.mjs'

/** A repository with two games, a page about both, and sounds that belong to the other one. */
export const many = () => {
  const at = join(folder('many'), 'my-games')
  cpSync(game(), at, { recursive: true })
  const all = readdirSync(at).filter((name) => name !== '.git')
  git(at, 'rm', '-rq', '--cached', '.')
  const one = folder('one')
  for (const name of all) renameSync(join(at, name), join(one, name))
  for (const inside of ['three-embers', 'other-game']) cpSync(one, join(at, inside), { recursive: true, filter: (path) => !path.endsWith('.gitmodules') })
  writeFileSync(join(at, 'other-game/bark.ogg'), 'a sound of the other game')
  // What somebody drew before the game was there is no part of it, and the sandbox does not know it.
  mkdirSync(join(at, 'three-embers/docs/ideas'), { recursive: true })
  writeFileSync(join(at, 'three-embers/docs/ideas/a-valley.jpg'), 'a picture of an idea')
  writeFileSync(join(at, 'README.md'), 'Two games.\n')
  writeFileSync(
    join(at, '.gitmodules'),
    ['other-game', 'three-embers'].map((name) => `[submodule "${name}/bloodbit"]\n\tpath = ${name}/bloodbit\n\turl = https://github.com/anything-that-has-blood/bloodbit.git\n`).join(''),
  )
  git(at, 'config', 'user.name', 'Somebody')
  git(at, 'config', 'user.email', 'somebody@localhost')
  git(at, 'add', '-A')
  for (const name of ['other-game', 'three-embers']) git(at, 'update-index', '--add', '--cacheinfo', `160000,${ENGINE},${name}/bloodbit`)
  git(at, 'commit', '-qm', 'Two games')
  return at
}
