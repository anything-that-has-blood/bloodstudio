// What the walks through a part need: a project that is there already, and the game in its frame.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ENGINE, engines, game, kept } from './game.mjs'
import { folder, program, start, until, visit } from './kit.mjs'

export const ask = async (home, method, path, body) => {
  const answer = await fetch(`${home}/api${path}`, { method, headers: { 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const text = await answer.text()
  if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${text}`)
  return text ? JSON.parse(text) : undefined
}

/** The project as it is after it came in, with all pictures. It is made once for each build of the program: that takes a minute. */
const brought = async () => {
  const mark = createHash('sha256').update(readFileSync(program)).update(ENGINE).digest('hex').slice(0, 12)
  const ready = join(kept, `brought-${mark}`)
  if (existsSync(ready)) return ready
  for (const old of readdirSync(kept)) if (old.startsWith('brought-')) rmSync(join(kept, old), { recursive: true, force: true })
  const half = mkdtempSync(join(kept, 'half-'))
  cpSync(game(), join(half, 'game'), { recursive: true })
  const studio = await start({ data: join(half, 'data'), env: { ENGINES: engines } })
  const { id } = await ask(studio.home, 'POST', '/projects', { from: join(half, 'game') })
  await until(async () => {
    const p = await ask(studio.home, 'GET', `/projects/${id}`)
    return p.page && p.work.length === 0
  }, 'the pictures of the game', 300_000)
  await studio.stop()
  rmSync(join(half, 'data/work'), { recursive: true, force: true })
  renameSync(half, ready)
  return ready
}

/** A studio with the game in it. `script` is what its false helper does. */
export const bring = async ({ script, env = {}, mode, args } = {}) => {
  const from = await brought()
  const data = join(folder('data'), 'data')
  const at = join(folder('game'), 'three-embers')
  cpSync(join(from, 'data'), data, { recursive: true })
  cpSync(join(from, 'game'), at, { recursive: true })
  const db = new DatabaseSync(join(data, 'studio.db'))
  db.prepare('UPDATE projects SET folder = ?, source = ?').run(at, at)
  const { id } = db.prepare('SELECT id FROM projects').get()
  db.close()
  const helper = script && `node ${join(import.meta.dirname, 'own-helper.mjs')} ${script}`
  const studio = await start({ data, mode, args, env: { ENGINES: engines, ...(helper ? { HELPER: helper } : {}), ...env } })
  const whole = () => ask(studio.home, 'GET', `/projects/${id}`)
  const page = await visit()
  return { studio: { ...studio, id, whole, at: `${studio.home}/p/${id}` }, page, folder: at }
}

export const frameOf = (page) => page.frames().find((frame) => frame.url().includes('/look/'))

let paper
const points = async (page, address) => {
  // The studio lets nothing load from a text, so an empty page reads the picture.
  paper ??= await (await page.context().browser().newContext()).newPage()
  return paper.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(data)).blob())
    const small = new OffscreenCanvas(160, 90)
    const pen = small.getContext('2d', { willReadFrequently: true })
    pen.drawImage(image, 0, 0, 160, 90)
    return [...pen.getImageData(0, 0, 160, 90).data]
  }, address)
}

/** What the game shows now, as points of colour. */
export const picture = async (page) => points(page, `data:image/png;base64,${(await page.locator('.stage').first().screenshot()).toString('base64')}`)

/** How many of a hundred points are different. */
export const apart = (a, b) => {
  let count = 0
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) count++
  return (count / (a.length / 4)) * 100
}

export const moves = async (page, before, least = 0.5) => apart(before, await picture(page)) > least

/** A picture that the studio kept, as points of colour. */
export const colours = async (page, name) => {
  const bytes = await (await page.request.get(new URL(`/pictures/${name}`, page.url()).href)).body()
  return points(page, `data:image/webp;base64,${bytes.toString('base64')}`)
}
