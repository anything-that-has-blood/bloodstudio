// The finished image in the place of the program: what `start` of kit.mjs is for one, this is for the other.
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { atEnd, freePort, until } from './kit.mjs'
import { signIn } from './owner.mjs'

export const IMAGE = process.env.TRY_IMAGE ?? 'bloodstudio'
export const docker = (...words) => execFileSync('docker', words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e9 }).trim()

/** Folders that stay for the next walk, so that a game is built from nothing only once. They are no part of what a walk proves. */
const KEPT = ['--volume', 'studio-try-seats:/app/data/work/seats', '--volume', 'studio-try-engines:/app/data/work/engines']

/** Some networks sign what goes through them. The container then trusts whom this computer trusts. */
export const signed = process.env.GIT_SSL_CAINFO ?? process.env.SSL_CERT_FILE ?? ''
const TRUST = existsSync(signed) ? ['--volume', `${signed}:/etc/ssl/certs/ca-certificates.crt:ro`] : []

/** `fill` gets the name of the volume before the start. `warm: false` begins with nothing at all, as on a new server. `fence: false` leaves out what helpers need. */
export const startImage = async ({ env = {}, fence = true, words = [], volume = `studio-try-${randomBytes(4).toString('hex')}`, fill, warm = true, port } = {}) => {
  const at = port ?? (await freePort())
  const name = `${volume}-run`
  const home = env.ORIGIN ?? `http://localhost:${at}`
  const said = () => {
    const out = spawnSync('docker', ['logs', name], { encoding: 'utf8', maxBuffer: 1e9 })
    return out.stdout + out.stderr
  }
  // Docker would give what it makes for the kept folders to root.
  docker('run', '--rm', '--user', 'root', '--entrypoint', 'sh', '--volume', `${volume}:/app/data`, ...(warm ? KEPT : []), IMAGE, '-c', 'mkdir -p /app/data/work && chown app /app/data /app/data/work /app/data/work/*; true')
  await fill?.(volume)
  const settings = Object.entries({ ORIGIN: home, FAST: 'off', ...env }).flatMap(([key, value]) => ['--env', `${key}=${value}`])
  const run = () => docker('run', '--detach', '--name', name, '--publish', `127.0.0.1:${at}:8090`, '--volume', `${volume}:/app/data`, ...(warm ? KEPT : []), ...(fence ? ['--cap-add', 'NET_ADMIN'] : []), '--memory', '8g', '--cpus', '4', ...settings, ...TRUST, ...words, IMAGE)
  const healthy = () => until(async () => (await fetch(`http://127.0.0.1:${at}/health`).catch(() => undefined))?.ok, () => `the image is not well: ${said().slice(-2000)}`, 60_000)
  const remove = () => spawnSync('docker', ['rm', '--force', name])
  atEnd(() => {
    // To look into it after a walk that failed.
    if (process.env.TRY_KEEP) return
    remove()
    spawnSync('docker', ['volume', 'rm', volume])
  })
  run()
  await healthy()

  return {
    home,
    port: at,
    name,
    volume,
    said,
    signIn: () => signIn({ near: home.startsWith('https:') ? `http://127.0.0.1:${at}` : home, said }),
    healthy,
    inside: (...more) => docker('exec', '--user', 'app', name, ...more),
    asRoot: (...more) => docker('exec', '--user', 'root', name, ...more),
    /** `kill -9` of everything in it at once, as when the power goes. */
    kill: () => docker('kill', '--signal', 'KILL', name),
    /** The same container again, with the same folder. */
    again: async () => {
      remove()
      run()
      await healthy()
    },
    stop: () => docker('stop', '--time', '20', name),
  }
}
