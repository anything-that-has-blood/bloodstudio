// What the walks through a part need: a project that is there already, and the game in its frame.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ENGINE, engines, game, kept } from './game.mjs'
import { docker, IMAGE, startImage } from './container.mjs'
import { folder, program, start, until, visit } from './kit.mjs'
import { signIn } from './owner.mjs'

/** With `--image` a walk tries the finished image and not the program. */
export const inImage = process.argv.includes('--image')

/** `at` is the address of a studio, or a studio in which somebody signed in. */
export const ask = async (at, method, path, body) => {
  const { home, headers = {} } = typeof at === 'string' ? { home: at } : at
  const answer = await fetch(`${home}/api${path}`, { method, headers: { 'content-type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const text = await answer.text()
  if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${text}`)
  return text ? JSON.parse(text) : undefined
}

/** Where the walks build. Blood checks everything anew in a folder that it does not know, which takes a minute. */
export const work = join(kept, 'work')

/** The project as it is after it came in, with all pictures. It is made once for each build of the program: that takes a minute. */
const brought = async () => {
  mkdirSync(kept, { recursive: true })
  const mark = createHash('sha256').update(readFileSync(program)).update(ENGINE).digest('hex').slice(0, 12)
  const ready = join(kept, `brought-${mark}`)
  if (existsSync(ready)) return ready
  for (const old of readdirSync(kept)) if (old.startsWith('brought-')) rmSync(join(kept, old), { recursive: true, force: true })
  // Each project that a walk brought in left copies of 190 MB there.
  rmSync(join(work, 'projects'), { recursive: true, force: true })
  const half = mkdtempSync(join(kept, 'half-'))
  cpSync(game(), join(half, 'game'), { recursive: true })
  const studio = await start({ data: join(half, 'data'), env: { ENGINES: engines, WORK: work } })
  const { id } = await ask(studio.home, 'POST', '/workspaces/home/projects', { from: join(half, 'game') })
  await until(async () => {
    const p = await ask(studio.home, 'GET', `/projects/${id}`)
    if (p.trouble) throw new Error(p.trouble)
    return p.page && p.work.length === 0
  }, 'the pictures of the game', 300_000)
  await studio.stop()
  renameSync(half, ready)
  return ready
}

/** Where the project of a walk lies: its data and its game, both as they were after it came in. */
const placed = async (game) => {
  const from = await brought()
  const data = join(folder('data'), 'data')
  cpSync(join(from, 'data'), data, { recursive: true })
  const db = new DatabaseSync(join(data, 'studio.db'))
  db.prepare('UPDATE projects SET folder = ?, source = ?').run(game, game)
  const { id } = db.prepare('SELECT id FROM projects').get()
  db.close()
  return { from: join(from, 'game'), data, id }
}

/** Runs a helper of ours in the place of a real one. */
const helperOf = (script) => (script ? { HELPER: `node ${join(import.meta.dirname, 'own-helper.mjs')} ${script}` } : {})

/** A studio with the game in it. `script` is what its false helper does, `brand` a folder with another logo and colours, and with `guest` nobody signed in. */
export const bring = async ({ script, env = {}, brand, args, words = [], guest = false, port, visitor, mode = inImage ? 'serve' : 'local' } = {}) => {
  const at = inImage ? '/app/data/home/three-embers' : join(folder('game'), 'three-embers')
  const { from, data, id } = await placed(at)
  let studio
  if (inImage) {
    studio = await startImage({
      port,
      env: { ...helperOf(script), ...(brand ? { BRAND: '/brand' } : {}), ...env },
      // The image has no Node, which only our helper needs. Its scripts are at the same place as outside.
      words: ['--volume', `${process.execPath}:/usr/local/bin/node:ro`, '--volume', `${import.meta.dirname}:${import.meta.dirname}:ro`, ...(brand ? ['--volume', `${brand}:/brand:ro`] : []), ...words],
      fill: (volume) =>
        docker('run', '--rm', '--user', 'root', '--entrypoint', 'sh', '--volume', `${volume}:/to`, '--volume', `${data}:/data:ro`, '--volume', `${from}:/game:ro`, IMAGE, '-c', 'cp -r /data/. /to/ && mkdir -p /to/home && cp -r /game /to/home/three-embers && chown -R app /to && chmod -R go-rwx /to'),
    })
  } else {
    cpSync(from, at, { recursive: true })
    const all = { ENGINES: engines, WORK: work, ...helperOf(script), ...(brand ? { BRAND: brand } : {}), ...env }
    studio = { ...(await start({ data, mode, args, port, env: all })), env: all }
  }
  const page = await visit(visitor)
  if (mode === 'serve' && !guest) {
    const { headers, cookies } = await signIn({ near: studio.home, said: studio.said })
    studio.headers = headers
    await page.context().addCookies(cookies)
  }
  const whole = () => ask(studio, 'GET', `/projects/${id}`)
  if (!guest) await until(async () => (await ask(studio, 'GET', '/state')).known, 'the runner', 20_000)
  if (inImage && !guest) {
    // The container knows neither the engine nor what was built from it. On a server that comes once, when the game comes in.
    await ask(studio, 'POST', `/projects/${id}/again`)
    await until(async () => {
      const p = await whole()
      if (p.trouble) throw new Error(p.trouble)
      return p.work.length === 0
    }, 'the game is ready in the image', 900_000)
  }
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
/** The same for the game in one named place of the page. */
export const seen = async (page, name) => points(page, `data:image/png;base64,${(await page.getByRole('region', { name }).locator('.stage').screenshot()).toString('base64')}`)

/** How many of a hundred points are different. */
export const apart = (a, b) => {
  let count = 0
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) count++
  return (count / (a.length / 4)) * 100
}

/** How many of a hundred points have another colour than the first one: none on an empty page, most in a game. */
export const drawn = async (page) => {
  const now = await picture(page)
  return apart(now, now.map((_, i) => now[i % 4]))
}

export const moves = async (page, before, least = 0.5) => apart(before, await picture(page)) > least

/** A picture that the studio kept, as points of colour. */
export const colours = async (page, name) => {
  const bytes = await (await page.request.get(new URL(`/pictures/${name}`, page.url()).href)).body()
  return points(page, `data:image/webp;base64,${bytes.toString('base64')}`)
}
