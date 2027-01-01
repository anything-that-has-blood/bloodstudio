// What all walks through the studio need: the program with an empty folder, a browser, pictures, and an end.
//
//   STUDIO=http://localhost:8080   uses one that runs already, such as the image
//   TRY_CHROME=/path               names the browser
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, globSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

export const root = resolve(import.meta.dirname, '../..')
export const pictures = join(root, 'dist/try')
mkdirSync(pictures, { recursive: true })

/** The program that people get. */
export const program = process.env.PROGRAM ?? join(root, 'bin/bloodstudio')

const ends = []
/** What has to happen at the end, also after a failure. */
export const atEnd = (run) => ends.push(run)

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** Asks again until it is so. `what` can be a function, for words that are only known when it did not come. */
export const until = async (ask, what, ms = 15_000) => {
  const end = Date.now() + ms
  let got
  while (Date.now() < end) {
    got = await ask()
    if (got) return got
    await sleep(50)
  }
  assert.fail(`${typeof what === 'function' ? what() : what}: ${JSON.stringify(got)}`)
}

export const freePort = () =>
  new Promise((done) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => done(port))
    })
  })

export const folder = (name) => {
  const made = mkdtempSync(join(tmpdir(), `studio-${name}-`))
  atEnd(() => rmSync(made, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }))
  return made
}

const STEPS = ['say', 'read', 'write', 'edit', 'remove', 'run', 'wait', 'hear', 'again', 'deaf', 'crash']
/** A command that stands in for Claude Code and follows a script: { 'words of the wish': [steps] }. The steps are in false-helper.mjs. Gives its path. */
export const falseHelper = (scripts) => {
  for (const [words, steps] of Object.entries(scripts)) for (const step of steps) assert(STEPS.some((name) => name in step), `"${words}" has a step that is not known: ${JSON.stringify(step)}`)
  const made = folder('helper')
  copyFileSync(join(import.meta.dirname, 'false-helper.mjs'), join(made, 'false-helper.mjs'))
  writeFileSync(join(made, 'script.json'), JSON.stringify(scripts))
  const command = join(made, 'claude')
  writeFileSync(command, `#!/bin/sh\nexec '${process.execPath}' '${made}/false-helper.mjs' "$@"\n`, { mode: 0o755 })
  return command
}

/** Starts `bloodstudio local` or `serve` as people do. Gives its address and a way to end it. */
export const start = async ({ mode = 'local', data = folder('data'), env = {}, args = [], port } = {}) => {
  if (process.env.STUDIO) return { home: process.env.STUDIO, data: '', said: () => '', stop: async () => {} }
  const at = port ?? (await freePort())
  const child = spawn(program, [mode, '--port', String(at), '--data', data, ...args], {
    // Only the walk about it builds each game twice: that takes all of the processor for a minute.
    env: { ...process.env, LOOK_IN: '', FAST: 'off', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let said = ''
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (text) => (said += text))
  let over = false
  const gone = new Promise((done) => child.on('exit', () => done((over = true))))
  const stop = async (signal = 'SIGTERM') => {
    if (!over) child.kill(signal)
    await gone
  }
  atEnd(() => stop())
  logs.push(() => said)
  const home = `http://localhost:${at}`
  await until(async () => over || (await fetch(`${home}/health`).catch(() => undefined))?.ok, `the studio does not start: ${said}`)
  assert(!over, `the studio ended: ${said}`)
  return { home, data, port: at, pid: child.pid, said: () => said, stop }
}

/** The small Chrome that Playwright brings. Without a graphics card a whole Chrome shows nothing of a game: its pictures come later and later. */
const shell = 'chromium_headless_shell-*/*/{chrome-headless-shell,headless_shell}'
const chrome = () =>
  process.env.TRY_CHROME ??
  [...globSync(`/opt/pw-browsers/${shell}`), ...globSync(`${process.env.HOME}/.cache/ms-playwright/${shell}`), process.env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((path) => path && existsSync(path))

/** Lets a computer without a graphics card draw with WebGPU, slowly. */
const SOFTWARE = ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
/** A Mac always has a graphics card, and drawing without it takes most of the processor. */
const DRAWS = process.platform === 'darwin' ? ['--enable-unsafe-webgpu'] : SOFTWARE

let browser
const troubles = []
/** A page of a new visitor. What goes wrong in it fails the walk. */
export const visit = async ({ width = 1440, height = 900, dark = true, ...more } = {}) => {
  if (!browser) {
    browser = await chromium.launch({ executablePath: chrome(), args: DRAWS })
    atEnd(() => browser.close())
  }
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', ...more })
  const page = await context.newPage()
  page.on('pageerror', (error) => troubles.push(error.stack ?? error.message))
  page.on('console', (line) => line.type() === 'error' && troubles.push(`${line.text()} (${line.location().url})`))
  page.setDefaultTimeout(15_000)
  return page
}

/** Expected failures, such as a server that somebody stopped. */
export const forgive = (part) => {
  for (let i = troubles.length - 1; i >= 0; i--) if (troubles[i].includes(part)) troubles.splice(i, 1)
}

/** A picture to look at, and no check. Without a graphics card, and with builds beside it, a page with a game in it may need more than 15 seconds for one. */
export const shoot = (page, name) => page.screenshot({ path: join(pictures, `${name}.png`), timeout: 60_000 })

/** Each control has a name for those who do not see it, each picture says what it shows, and nothing sticks out of the window. */
export const soundFor = async (page, name) => {
  const faults = await page.evaluate(() => {
    const out = []
    const shown = (el) => el.checkVisibility({ visibilityProperty: true })
    for (const el of document.querySelectorAll('button, a, input, select, textarea, [role=slider]')) {
      if (!shown(el)) continue
      const label = el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.innerText || el.title || (el.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.innerText ?? '').join('')
      if (!label.trim()) out.push(`no name: ${el.outerHTML.slice(0, 160)}`)
    }
    for (const el of document.querySelectorAll('img')) if (!el.hasAttribute('alt')) out.push(`no words for a picture: ${el.src}`)
    for (const el of document.querySelectorAll('iframe')) if (!el.title) out.push(`no title for a frame: ${el.src}`)
    if (document.documentElement.scrollWidth > innerWidth) out.push(`${document.documentElement.scrollWidth} wide in a window of ${innerWidth}`)
    // Contrast of words with what is right behind them.
    const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const rgba = (colour) => {
      paint.clearRect(0, 0, 1, 1)
      paint.fillStyle = colour
      paint.fillRect(0, 0, 1, 1)
      return [...paint.getImageData(0, 0, 1, 1).data]
    }
    const light = ([r, g, b]) => [r, g, b].map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (!own || !shown(el) || el.closest(':disabled, [aria-busy=true], [data-over-picture], option')) continue
      let ground
      for (let up = el; up && !ground; up = up.parentElement) {
        const colour = rgba(getComputedStyle(up).backgroundColor)
        if (colour[3] === 255) ground = colour
      }
      const [a, b] = [light(rgba(getComputedStyle(el).color)), light(ground ?? [255, 255, 255])].sort((x, y) => y - x)
      const contrast = (a + 0.05) / (b + 0.05)
      if (contrast < 4.5) out.push(`contrast ${contrast.toFixed(1)}: "${el.textContent.trim().slice(0, 40)}"`)
    }
    return out
  })
  assert.deepEqual(faults, [], `${name} is not for everybody`)
}

/** What the studios of a walk said. When a step fails, their mistakes tell more than the page. */
const logs = []

/** Runs the steps one after the other, says how long each took, and ends everything. */
export const walk = async (steps) => {
  let bad
  for (const [name, run] of Object.entries(steps)) {
    const begin = performance.now()
    try {
      await run()
      if (troubles.length) throw new Error(`the page had trouble:\n${troubles.join('\n')}`)
      console.log(`ok   ${name} (${Math.round(performance.now() - begin)} ms)`)
    } catch (error) {
      console.log(`BAD  ${name}\n${error.stack}`)
      for (const said of logs) for (const line of said().split('\n').filter((l) => /error/i.test(l)).slice(-5)) console.log(`     the studio: ${line}`)
      for (const page of (browser?.contexts() ?? []).flatMap((c) => c.pages()).filter((p) => p.url() !== 'about:blank')) await shoot(page, 'bad').catch(() => {})
      bad = true
      break
    }
  }
  for (const run of ends.reverse()) await Promise.resolve().then(run).catch((error) => console.log(`at the end: ${error.message}`))
  console.log(bad ? 'It does not work.' : 'All of it works.')
  process.exit(bad ? 1 : 0)
}
