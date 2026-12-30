// Stands in for Claude Code in the tests: it follows a script, and tells each step in the same lines (as version 2.1.358 writes them).
// `falseHelper` of kit.mjs makes a command `claude` of it, with script.json beside it: { "words of the wish": [steps] }. The longest words that are in the message choose.
//
//   { say: 'text' }                      { read: 'path' }    { write: 'path', text }    { edit: 'path', from, to }    { remove: 'path' }
//   { run: 'command' }                   { wait: ms }        { hear: true }  waits for the next message
//   { again: true }  from the beginning  { deaf: true }  only force ends it from now on    { crash: code, error: 'text' }  ends without a last line
//
// It guards nothing: a path may lead out of the folder. To hold it back is the work of the runner.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'

const refuse = (why) => {
  console.error(`Error: ${why}`)
  process.exit(1)
}

const text = { type: 'string' }
const texts = { type: 'string', multiple: true }
const yes = { type: 'boolean' }
let asked
try {
  asked = parseArgs({
    allowPositionals: true,
    options: { print: { ...yes, short: 'p' }, verbose: yes, 'output-format': text, 'input-format': text, resume: { ...text, short: 'r' }, 'session-id': text, model: text, 'permission-mode': text, 'add-dir': texts, 'mcp-config': texts, 'strict-mcp-config': yes, 'no-session-persistence': yes, 'setting-sources': text, 'allowedTools': texts, 'disallowedTools': texts, 'append-system-prompt': text },
  })
} catch (error) {
  refuse(`the false helper does not know this: ${error.message}`)
}
const { values: options, positionals } = asked
if (!options.print || options['output-format'] !== 'stream-json') refuse('the false helper only knows -p --output-format stream-json')
if (!options.verbose) refuse('When using --print, --output-format=stream-json requires --verbose')

const scripts = JSON.parse(readFileSync(join(import.meta.dirname, 'script.json'), 'utf8'))
const session = options.resume ?? options['session-id'] ?? randomUUID()
const model = options.model ?? 'false'
const here = process.cwd()

const tell = (line) => process.stdout.write(`${JSON.stringify({ ...line, session_id: session, uuid: randomUUID() })}\n`)

let deaf = false
let running
const leave = async (code) => {
  await new Promise((done) => process.stdout.write('', done))
  process.exit(code)
}
process.on('SIGTERM', () => {
  if (deaf) return
  running?.kill('SIGKILL')
  leave(143)
})
process.on('SIGINT', () => {
  if (deaf) return
  running?.kill('SIGKILL')
  tell({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] }, parent_tool_use_id: null })
  tell({ type: 'result', subtype: 'error_during_execution', is_error: true, errors: [], stop_reason: null, num_turns: 1, duration_ms: 0, duration_api_ms: 0, total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 }, permission_denials: [] })
  leave(0)
})

// Messages wait here until a turn begins with them or a step hears them.
const messages = []
let closed = false
let wake = () => {}
const next = async () => {
  while (!messages.length && !closed) await new Promise((done) => (wake = done))
  return messages.shift()
}
const listen = async () => {
  if (options['input-format'] === 'stream-json') {
    for await (const line of createInterface({ input: process.stdin })) {
      if (!line.trim()) continue
      const { type, message } = JSON.parse(line)
      if (type !== 'user') continue
      messages.push(typeof message.content === 'string' ? message.content : message.content.map((part) => part.text ?? '').join('\n'))
      wake()
    }
  } else if (positionals.length) messages.push(positionals.join(' '))
  else {
    let all = ''
    for await (const part of process.stdin) all += part
    messages.push(all)
  }
  closed = true
  wake()
}

const shell = (command) =>
  new Promise((done) => {
    running = spawn('/bin/sh', ['-c', command], { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    for (const pipe of [running.stdout, running.stderr]) pipe.on('data', (part) => (out += part))
    running.on('close', (code) => {
      running = undefined
      done(code === 0 ? { content: out.trimEnd(), is_error: false } : { content: `Exit code ${code}\n${out}`.trimEnd(), is_error: true })
    })
  })

/** A step that Claude Code does with a tool: its name, what goes in, and the work. */
const tool = (step) => {
  const path = resolve(here, step.read ?? step.write ?? step.edit ?? '')
  if (step.read) return ['Read', { file_path: path }, () => ({ content: readFileSync(path, 'utf8') })]
  if (step.write)
    return ['Write', { file_path: path, content: step.text }, () => {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, step.text)
      return { content: `File created successfully at: ${path}` }
    }]
  if (step.edit)
    return ['Edit', { replace_all: false, file_path: path, old_string: step.from, new_string: step.to }, () => {
      const before = readFileSync(path, 'utf8')
      if (!before.includes(step.from)) throw new Error(`String to replace not found in file.\nString: ${step.from}`)
      writeFileSync(path, before.replace(step.from, () => step.to))
      return { content: `The file ${path} has been updated successfully.` }
    }]
  const command = step.run ?? `rm -r '${step.remove.replaceAll("'", "'\\''")}'`
  return ['Bash', { command, description: 'A step of the script' }, () => shell(command)]
}

const speak = (content) =>
  tell({ type: 'assistant', message: { id: `msg_${randomUUID()}`, type: 'message', role: 'assistant', model, content: [content], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }, parent_tool_use_id: null })

const turn = async (words) => {
  const key = Object.keys(scripts).filter((part) => words.includes(part)).sort((a, b) => b.length - a.length)[0]
  if (!key) refuse(`the false helper has no script for: ${words}`)
  const begin = Date.now()
  const steps = scripts[key]
  let result = ''
  let turns = 1
  for (let at = 0; at < steps.length; at++) {
    const step = steps[at]
    if (step.say) speak({ type: 'text', text: (result = step.say) })
    else if (step.wait) await sleep(step.wait)
    else if (step.hear) {
      if ((await next()) === undefined) refuse('the false helper waits for a message, and its input is closed')
    } else if (step.again) at = -1
    else if (step.deaf) deaf = true
    else if (step.crash) {
      if (step.error) console.error(step.error)
      await leave(step.crash)
    }
    else {
      const [name, input, work] = tool(step)
      const id = `toolu_${randomUUID()}`
      turns++
      speak({ type: 'tool_use', id, name, input })
      let got
      try {
        got = await work()
      } catch (error) {
        got = { content: `<tool_use_error>${error.message}</tool_use_error>`, is_error: true }
      }
      tell({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, ...got }] }, parent_tool_use_id: null })
    }
  }
  tell({ type: 'result', subtype: 'success', is_error: false, result, stop_reason: 'end_turn', num_turns: turns, duration_ms: Date.now() - begin, duration_api_ms: 0, total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 }, permission_denials: [] })
}

const listening = listen()
let begun = false
for (let words = await next(); words !== undefined; words = await next()) {
  if (!begun) tell({ type: 'system', subtype: 'init', cwd: here, tools: ['Bash', 'Edit', 'Read', 'Write'], mcp_servers: [], model, permissionMode: options['permission-mode'] ?? 'default' })
  begun = true
  await turn(words)
}
await listening
