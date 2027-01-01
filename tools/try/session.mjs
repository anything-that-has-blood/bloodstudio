// Row 1.15: a person talks with the Claude Code that they started themselves, and the studio shows what comes of it. An agent of ours stands in for it here: it reads what the
// page gives to Claude Code, calls the tools over MCP, and works with the shell.
//
//   node tools/try/session.mjs --real   lets the real Claude Code do the first change, with the login of whoever starts this. It uses that account.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { git } from './game.mjs'
import { folder as made, shoot, soundFor, until, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

const real = process.argv.includes('--real')
const run = promisify(execFile)
let studio
let page
let folder
let server
let count = 0

const send = (body, headers = {}) =>
  fetch(server, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++count, ...body }) })
/** Calls a tool as an agent does. */
const use = async (name, args = {}) => {
  const { result } = await (await send({ method: 'tools/call', params: { name, arguments: args } })).json()
  return { bad: !!result.isError, text: result.content[0].text }
}
const good = async (name, args) => {
  const { bad, text } = await use(name, args)
  assert(!bad, `${name}: ${text}`)
  return text
}
/** What the button of the page would open. */
const opens = async () => {
  const link = new URL(await page.getByRole('link', { name: 'Start in Claude Code' }).getAttribute('href'))
  return { where: `${link.protocol}//${link.host}`, cwd: link.searchParams.get('cwd'), words: link.searchParams.get('q') }
}
const idIn = (text) => text.match(/The id of the (?:version|project) is (\w+)\./)[1]
/** The copy and the command of a version, once the studio has made it. */
const begin = async (args) => {
  const version = idIn(await good('start_version', args))
  let text
  await until(async () => (text = await good('read_version', { version })).includes('YOUR COPY: '), 'the copy', 120_000)
  return { version, text, copy: text.match(/YOUR COPY: (.+)/)[1] }
}
const studioSays = (one, ...words) => run('sh', [join(one.copy, '.studio', one.version), ...words], { timeout: 600_000 }).then(({ stdout }) => stdout)
const change = (one, file, from, to) => {
  const text = readFileSync(join(one.copy, file), 'utf8')
  assert(text.includes(from), `${file} has no "${from}"`)
  writeFileSync(join(one.copy, file), text.replace(from, to))
}
const stateOf = async (id) => (await studio.whole()).versions.find((v) => v.id === id)
let first

await walk({
  'the page opens Claude Code with the wish of the person': async () => {
    ;({ studio, page, folder } = await bring({ env: { LOOK_IN: made('home') } }))
    await page.goto(`${studio.at}/part/jump`)
    await page.getByLabel('What should be different?').fill('It should jump 1.5 m high, "like a cat" & not higher.')
    const { where, cwd, words } = await opens()
    assert.equal(where, 'claude-cli://open')
    assert.match(words, /“studio”/)
    assert.match(words, new RegExp(`${studio.id}.*Jump.*\\(jump\\)`))
    assert(words.endsWith('What I want: It should jump 1.5 m high, "like a cat" & not higher.'), words)
    // Claude Code finds the studio by the file in the folder in which it starts.
    server = JSON.parse(readFileSync(join(cwd, '.mcp.json'), 'utf8')).mcpServers.studio.url
    assert.equal(new URL(server).port, new URL(studio.home).port)
    await soundFor(page, 'A part with the button')
    await shoot(page, 'session-part')
  },
  'the command for a terminal says the same': async () => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.getByRole('button', { name: 'Copy as a command' }).click()
    const { cwd, words } = await opens()
    const command = await page.evaluate(() => navigator.clipboard.readText())
    const { stdout } = await run('sh', ['-c', command.replace('&& claude ', '&& printf "%s|%s" "$PWD" ')])
    assert.equal(stdout, `${cwd}|${words}`)
  },
  'an agent learns how the studio works, and no website gets in': async () => {
    const hello = await (await send({ method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'try', version: '1' } } })).json()
    assert.match(hello.result.instructions, /Put it in the game/)
    assert(!hello.result.instructions.includes('STUDIO'))
    const { result } = await (await send({ method: 'tools/list' })).json()
    assert.deepEqual(result.tools.map((t) => t.name).sort(), ['find_parts', 'keep_for_later', 'list_projects', 'open_game', 'read_project', 'read_version', 'start_game', 'start_version', 'write_idea'])
    assert.equal((await send({ method: 'tools/list' }, { origin: 'https://evil.test' })).status, 403)
    assert((await good('list_projects')).includes(studio.id))
    assert.match(await good('read_project', { project: studio.id }), /- jump: Jump \(mechanic\)/)
    assert.deepEqual(await use('read_project', { project: 'nothing' }), { bad: true, text: 'There is no such thing. Check the ids with list_projects and read_project.' })
    assert((await use('start_version', { project: studio.id, words: 'Higher' })).text.includes('Give either part'))
  },
  'it works in its copy, and the person sees each step': async () => {
    if (real) {
      const { cwd, words } = await opens()
      const { stdout } = await run('claude', ['-p', words, '--mcp-config', join(cwd, '.mcp.json'), '--strict-mcp-config', '--permission-mode', 'acceptEdits', '--allowedTools', 'mcp__studio,Bash,Read,Edit,Write,Glob,Grep', '--no-session-persistence'], { cwd, timeout: 15 * 60_000, env: { ...process.env, CLAUDECODE: '' } })
      console.log(`Its last words: ${stdout.trim()}`)
      first = { version: (await studio.whole()).versions[0].id }
      return
    }
    first = await begin({ project: studio.id, part: 'jump', words: 'It should jump 1.5 m high.' })
    assert.match(first.text, /WHAT THEY SAID: It should jump 1\.5 m high\./)
    assert(!first.text.includes('sh .studio/studio'), 'the task names a command that is not there')
    await page.getByText('being made by Claude Code').waitFor()
    change(first, 'game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.5')
    // Nobody called the command yet.
    await page.locator('.film li').first().waitFor({ timeout: 90_000 })
    await shoot(page, 'session-step')
  },
  'what the person says and what was held back come with the next look': async () => {
    if (real) return
    await ask(studio, 'POST', `/versions/${first.version}/say`, { words: 'Please not higher than that.' })
    writeFileSync(join(first.copy, 'README.md'), 'Mine now')
    await until(async () => (await studioSays(first, 'look')).includes('THE PERSON SAYS: Please not higher than that.'), 'the words of the person', 60_000)
    assert((await stateOf(first.version)).held.some((h) => h.file === 'README.md'))
    assert.notEqual(readFileSync(join(first.copy, 'README.md'), 'utf8'), 'Mine now')
    assert(existsSync(join(first.copy, '.studio/look.webp')))
    await studioSays(first, 'later', 'A cat could follow the ranger.')
  },
  'it cannot end with a game that does not hold': async () => {
    if (real) return
    change(first, 'game/game.blood', 'const JUMP: f32 = 1.5', 'const JUMP: f32 = 0.05')
    assert.match(await studioSays(first, 'done', 'It is lower.'), /^NOT YET: The game has its own checks/)
    assert.equal((await stateOf(first.version)).state, 'making')
    change(first, 'game/game.blood', 'const JUMP: f32 = 0.05', 'const JUMP: f32 = 1.5')
    assert.match(await studioSays(first, 'done', 'The ranger jumps 1.5 m high now.'), /The version is ready/)
  },
  'the person decides, and the game has it': async () => {
    await until(async () => (await stateOf(first.version)).state !== 'making', 'it is over', 60_000)
    const { state, trouble, told } = await stateOf(first.version)
    assert.deepEqual([state, trouble], ['new', ''])
    if (!real) assert.equal(told, 'The ranger jumps 1.5 m high now.')
    assert.match(git(folder, 'show', `refs/studio/${first.version}:game/game.blood`), /const JUMP: f32 = 1\.5\b/)
    assert.equal(git(folder, 'status', '--short'), '', 'the folder of the person stays as it was')
    await page.goto(`${studio.at}/part/jump/${first.version}`)
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor()
    await shoot(page, 'session-done')
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await until(async () => (await stateOf(first.version)).state === 'in', 'it goes in', 240_000)
    assert.match(await good('read_version', { version: first.version }), /in the game/)
  },
  'when the person stops it, its command is gone': async () => {
    if (real) return
    const one = await begin({ project: studio.id, part: 'stairs', words: 'Steeper' })
    await ask(studio, 'POST', `/versions/${one.version}/stop`)
    await until(async () => (await stateOf(one.version)).state !== 'making', 'it has stopped', 60_000)
    await assert.rejects(studioSays(one, 'look'))
    assert.match(await good('read_version', { version: one.version }), /does not work/)
  },
  'somebody without an idea takes one, and the agent starts that game': async () => {
    await page.goto(`${studio.home}/new`)
    assert.equal(await page.getByRole('link', { name: 'Start in Claude Code' }).count(), 0, 'it has no name yet')
    await page.getByLabel('What is your game called?').fill('My own')
    await page.getByRole('button', { name: /Cloud courier/ }).click()
    await page.getByRole('button', { name: 'Take mine back' }).click()
    assert.equal(await page.getByLabel('What is your game called?').inputValue(), 'My own')
    await page.getByRole('button', { name: /Cloud courier/ }).click()
    assert.equal(await page.getByRole('radio', { name: /Jump and run/ }).isChecked(), true)
    const { words } = await opens()
    assert.match(words, /start_game: the recipe “platformer”, the name “Cloud courier”/)
    assert.match(words, /The idea: You bring letters/)
    await soundFor(page, 'A new game with ideas')
    await shoot(page, 'session-ideas')
    if (real) return
    const project = idIn(await good('start_game', { name: 'Cloud courier', recipe: 'platformer', idea: 'You bring letters to people who live on clouds.' }))
    let text
    await until(async () => (text = await good('read_project', { project })).includes('It is ready'), 'the new game', 300_000)
    assert.match(text, /You bring letters to people who live on clouds\./)
    await page.goto(`${studio.home}/p/${project}`)
    await page.getByRole('link', { name: 'Start in Claude Code' }).waitFor()
    await shoot(page, 'session-project')
  },
})
