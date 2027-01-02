// Row 3.12: the studio is on a server, and a person talks with the Claude Code on their own computer, which they connected. An agent of ours stands in for it, as in session.mjs: it starts
// the program that the folder names, and speaks MCP with it over its input and output.
//
//   node tools/try/session-far.mjs --real   lets the real Claude Code do the change, with the login of whoever starts this. It uses that account.
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'
import { engines } from './game.mjs'
import { atEnd, folder, program, shoot, soundFor, until, walk } from './kit.mjs'
import { bring, inImage } from './part.mjs'

const real = process.argv.includes('--real')
const run = promisify(execFile)
let studio
let page
let far
let agent
let desk
let version
const own = folder('own')
const kept = folder('far')

const connect = (...words) => {
  const child = spawn(program, ['connect', ...words], { env: { ...process.env, XDG_DATA_HOME: own, WORK: kept, ENGINES: engines }, stdio: ['ignore', 'pipe', 'pipe'] })
  let said = ''
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (text) => (said += text))
  const ended = new Promise((done) => child.on('exit', done))
  atEnd(() => child.kill('SIGKILL'))
  return { said: () => said, ended, stop: async () => (child.kill('SIGTERM'), await ended) }
}
/** Starts what the folder names, as Claude Code does. */
const wake = (at) => {
  const { command, args } = JSON.parse(readFileSync(join(at, '.mcp.json'), 'utf8')).mcpServers.studio
  const child = spawn(command, args, { cwd: at, stdio: ['pipe', 'pipe', 'inherit'] })
  atEnd(() => child.kill('SIGKILL'))
  const waiting = new Map()
  createInterface({ input: child.stdout }).on('line', (line) => {
    const answer = JSON.parse(line)
    waiting.get(answer.id)?.(answer)
  })
  let count = 0
  const send = (method, params) => {
    const id = `call ${++count}`
    return new Promise((done) => {
      waiting.set(id, done)
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    })
  }
  return {
    send,
    tell: (method) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`),
    use: async (name, args = {}) => {
      const { result } = await send('tools/call', { name, arguments: args })
      assert(!result.isError, `${name}: ${result.content[0].text}`)
      return result.content[0].text
    },
    stop: () => (child.stdin.end(), new Promise((done) => child.on('exit', done))),
  }
}
const opens = async () => {
  const link = new URL(await page.getByRole('link', { name: 'Start in Claude Code' }).getAttribute('href'))
  return { cwd: link.searchParams.get('cwd'), words: link.searchParams.get('q') }
}
const key = () => JSON.parse(readFileSync(join(own, 'bloodstudio/computers', readdirSync(join(own, 'bloodstudio/computers'))[0]), 'utf8')).key
const stateOf = async (id) => (await studio.whole()).versions.find((v) => v.id === id)

await walk({
  'without a computer the page says what to do': async () => {
    ;({ studio, page } = await bring({ mode: 'serve', env: inImage ? {} : { FENCE: 'off' } }))
    await page.goto(studio.at)
    await page.getByText('You can also work from your own Claude Code.').waitFor()
    assert.equal(await page.getByText('Start in Claude Code').count(), 0)
    await shoot(page, 'session-far-none')
    await page.getByRole('link', { name: 'Connect your computer first.' }).click()
    await page.getByRole('button', { name: 'Connect a computer' }).click()
    const words = (await page.locator('.command').innerText()).split(' ')
    far = connect(...words.slice(2))
    await page.getByText('Connected', { exact: true }).waitFor()
  },
  'with one the button is in all three places': async () => {
    await page.goto(`${studio.home}/new`)
    await page.getByRole('button', { name: /Cloud courier/ }).click()
    assert.match((await opens()).words, /the name “Cloud courier”, the workspace home\./)
    await page.getByRole('button', { name: 'Start it here' }).waitFor()
    await shoot(page, 'session-far-new')
    await page.goto(studio.at)
    await page.getByText(/^It opens in a terminal on “.+”, so press it there\./).waitFor()
    await opens()
    await shoot(page, 'session-far-project')
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').fill('It should jump 1.5 m high.')
    desk = (await opens()).cwd
    await soundFor(page, 'A part with the button, on a server')
    await shoot(page, 'session-far-part')
  },
  'the key of the computer is not where the agent starts': async () => {
    assert(!readFileSync(join(desk, '.mcp.json'), 'utf8').includes(key()))
    agent = wake(desk)
    const { result } = await agent.send('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'try', version: '1' } })
    assert.match(result.instructions, /Put it in the game/)
    agent.tell('notifications/initialized')
    assert.equal((await agent.send('tools/list')).result.tools.length, 9)
    assert((await agent.use('list_projects')).includes(studio.id))
    assert.match(await agent.use('read_project', { project: studio.id }), /- jump: Jump \(mechanic\)/)
  },
  'nobody gets in without that key': async () => {
    const list = { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }
    const type = { 'content-type': 'application/json' }
    for (const [path, headers] of [['/internal/agent', {}], ['/internal/agent', { 'x-runner-key': 'x'.repeat(64) }], ['/internal/agent', studio.headers], ['/mcp', { 'x-runner-key': key() }], ['/mcp', studio.headers]])
      assert.equal((await fetch(`${studio.home}${path}`, { ...list, headers: { ...type, ...headers } })).status, 404, path)
  },
  'it works in a copy on this computer, and the person sees each step': async () => {
    if (real) {
      const { words } = await opens()
      const { stdout } = await run('claude', ['-p', words, '--mcp-config', join(desk, '.mcp.json'), '--strict-mcp-config', '--permission-mode', 'acceptEdits', '--allowedTools', 'mcp__studio,Bash,Read,Edit,Write,Glob,Grep', '--no-session-persistence'], { cwd: desk, timeout: 15 * 60_000, env: { ...process.env, CLAUDECODE: '' } })
      console.log(`Its last words: ${stdout.trim()}`)
      version = (await studio.whole()).versions[0].id
      return
    }
    version = (await agent.use('start_version', { project: studio.id, part: 'jump', words: 'It should jump 1.5 m high.' })).match(/The id of the version is (\w+)\./)[1]
    let text
    await until(async () => (text = await agent.use('read_version', { version })).includes('YOUR COPY: '), 'the copy', 180_000)
    const copy = text.match(/YOUR COPY: (.+)/)[1]
    assert(copy.startsWith(`${desk}/`), `${copy} is not below ${desk}`)
    await page.getByText(/being made by Claude Code on /).waitFor()
    const file = join(copy, 'game/game.blood')
    const before = readFileSync(file, 'utf8')
    assert(before.includes('const JUMP: f32 = 1.25'))
    writeFileSync(file, before.replace('const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.5'))
    const says = (...words) => run('sh', [join(copy, '.studio', version), ...words], { timeout: 600_000 }).then(({ stdout }) => stdout)
    await says('look')
    await page.locator('.film li').first().waitFor({ timeout: 90_000 })
    await shoot(page, 'session-far-step')
    assert.match(await says('done', 'The ranger jumps 1.5 m high now.'), /The version is ready/)
  },
  'the person decides, and the game on the server has it': async () => {
    await until(async () => (await stateOf(version)).state !== 'making', 'it is over', 60_000)
    const { state, trouble } = await stateOf(version)
    assert.deepEqual([state, trouble], ['new', ''])
    await page.goto(`${studio.at}/part/jump/${version}`)
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await stateOf(version)).state === 'in', 'it goes in', 240_000)
    assert.match(await agent.use('read_version', { version }), /in the game/)
  },
  'when the program there stops the button goes, and comes back with it': async () => {
    await far.stop()
    await page.goto(studio.at)
    await page.getByText(/^To start Claude Code from here, “.+” has to be connected\./).waitFor({ timeout: 40_000 })
    far = connect(studio.home)
    await page.getByRole('link', { name: 'Start in Claude Code' }).waitFor({ timeout: 40_000 })
  },
  'taken away, the agent is out at once': async () => {
    await page.goto(`${studio.home}/settings`)
    await page.getByRole('button', { name: 'Take away' }).click()
    await page.getByText(/^There is none yet|^Helpers are off/).waitFor()
    const { error } = await agent.send('tools/call', { name: 'list_projects', arguments: {} })
    assert.match(error.message, /does not know this computer any more/)
    assert.equal(await agent.stop(), 0)
    await far.ended
  },
})
