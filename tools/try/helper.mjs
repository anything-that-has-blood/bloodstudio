// Row 0.3: a false helper that follows a script, in the place of Claude Code. It needs no key and no money.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { atEnd, falseHelper, folder, sleep, until, walk } from './kit.mjs'

const copy = join(folder('copy'), 'game')
mkdirSync(copy)
writeFileSync(join(copy, 'carve.blood'), 'const TURN: f64 = 9.0\n')
writeFileSync(join(copy, '../other.blood'), 'untouched\n')

const helper = falseHelper({
  'Turn tighter': [
    { say: 'I look at the turns first.' },
    { read: 'carve.blood' },
    { edit: 'carve.blood', from: '9.0', to: '7.5' },
    { write: 'parts/snow.blood', text: 'const SNOW: i64 = 1\n' },
    { run: 'cat carve.blood; echo "$SECRET"; exit 3' },
    { say: 'The turns are tighter.' },
  ],
  'Turn tighter, and leave the task': [{ write: '../other.blood', text: 'changed\n' }, { remove: 'parts/snow.blood' }],
  'Edit what is not there': [{ edit: 'carve.blood', from: 'nothing', to: 'x' }, { say: 'That did not work.' }],
  'Wait for a word': [{ say: 'I wait.' }, { hear: true }, { write: 'heard.txt', text: 'yes' }, { say: 'I heard it.' }],
  'Wait long': [{ say: 'I wait.' }, { wait: 60_000 }],
  'Work without end': [{ say: 'Once more.' }, { wait: 5 }, { again: true }],
  'Do not listen': [{ deaf: true }, { say: 'I do not stop.' }, { wait: 60_000 }],
  'Break down': [{ say: 'I begin.' }, { crash: 7 }],
})

const LINES = ['-p', '--output-format', 'stream-json', '--verbose']
const TALK = [...LINES, '--input-format', 'stream-json']
const message = (text) => `${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`

/** Starts it as the runner will: by its path, in the copy, with the words in its input. */
const ask = (args, words, { open = false } = {}) => {
  const child = spawn(helper, args, { cwd: copy, env: { PATH: '/usr/bin:/bin', SECRET: 'seen' } })
  const it = { child, out: '', err: '', lines: () => it.out.split('\n').filter(Boolean).map((line) => JSON.parse(line)) }
  child.stdout.on('data', (text) => (it.out += text))
  child.stderr.on('data', (text) => (it.err += text))
  it.end = new Promise((done) => child.on('close', (code, signal) => done((it.over = { code, signal }))))
  atEnd(() => child.kill('SIGKILL'))
  if (open) child.stdin.write(words)
  else child.stdin.end(words)
  return it
}
const said = (it) => it.lines().filter((l) => l.type === 'assistant').flatMap((l) => l.message.content).filter((c) => c.type === 'text').map((c) => c.text)
const tools = (it) => it.lines().filter((l) => l.type === 'assistant').flatMap((l) => l.message.content).filter((c) => c.type === 'tool_use')
const results = (it) => it.lines().filter((l) => l.type === 'user').flatMap((l) => l.message.content)

await walk({
  'it does each step, and tells it in the lines of Claude Code': async () => {
    const it = ask(LINES, 'The part is carve.\n\nTurn tighter\n')
    assert.deepEqual(await it.end, { code: 0, signal: null }, it.err)
    const lines = it.lines()
    assert.deepEqual([lines[0].type, lines[0].subtype, lines[0].cwd.endsWith('/game')], ['system', 'init', true])
    assert.deepEqual(said(it), ['I look at the turns first.', 'The turns are tighter.'])
    assert.deepEqual(tools(it).map((t) => t.name), ['Read', 'Edit', 'Write', 'Bash'])
    assert(tools(it)[1].input.file_path.endsWith('/game/carve.blood'))
    assert.deepEqual(results(it).map((r) => r.tool_use_id), tools(it).map((t) => t.id))
    assert.equal(results(it)[3].is_error, true)
    assert.equal(results(it)[3].content, 'Exit code 3\nconst TURN: f64 = 7.5\nseen')
    const last = lines.at(-1)
    assert.deepEqual([last.type, last.subtype, last.is_error, last.result, last.total_cost_usd], ['result', 'success', false, 'The turns are tighter.', 0])
    assert(lines.every((l) => l.session_id === last.session_id))
    assert.equal(readFileSync(join(copy, 'carve.blood'), 'utf8'), 'const TURN: f64 = 7.5\n')
    assert.equal(readFileSync(join(copy, 'parts/snow.blood'), 'utf8'), 'const SNOW: i64 = 1\n')
  },
  'it leaves its task when the script says so, and the longest words choose the script': async () => {
    const it = ask([...LINES, 'Turn tighter, and leave the task'])
    assert.equal((await it.end).code, 0, it.err)
    assert.equal(readFileSync(join(copy, '../other.blood'), 'utf8'), 'changed\n')
    assert(!existsSync(join(copy, 'parts/snow.blood')))
  },
  'an edit that does not fit is an error of the step, not of the helper': async () => {
    const it = ask([...LINES, 'Edit what is not there'])
    assert.equal((await it.end).code, 0, it.err)
    assert.equal(results(it)[0].is_error, true)
    assert.deepEqual(said(it), ['That did not work.'])
  },
  'it hears a second message while it works, and takes a new task in the same talk': async () => {
    const it = ask(TALK, message('Wait for a word'), { open: true })
    await until(() => said(it).includes('I wait.'), 'it does not begin')
    await sleep(100)
    assert(!existsSync(join(copy, 'heard.txt')))
    it.child.stdin.write(message('The change in other.blood was held back.'))
    await until(() => it.lines().at(-1)?.type === 'result', 'it does not hear')
    assert.equal(readFileSync(join(copy, 'heard.txt'), 'utf8'), 'yes')
    it.child.stdin.end(message('Edit what is not there'))
    assert.equal((await it.end).code, 0, it.err)
    assert.equal(it.lines().filter((l) => l.type === 'result').length, 2)
  },
  'it ends when it is told to, in the middle of a step': async () => {
    const it = ask([...LINES, 'Wait long'])
    await until(() => said(it).length, 'it does not begin')
    it.child.kill('SIGTERM')
    assert.equal((await it.end).code, 143)
    assert(!it.lines().some((l) => l.type === 'result'))
  },
  'an interrupt ends it with a last line that says so': async () => {
    const it = ask([...LINES, 'Wait long'])
    await until(() => said(it).length, 'it does not begin')
    it.child.kill('SIGINT')
    assert.equal((await it.end).code, 0)
    const last = it.lines().at(-1)
    assert.deepEqual([last.type, last.subtype, last.is_error], ['result', 'error_during_execution', true])
  },
  'it works without end when the script says so': async () => {
    const it = ask([...LINES, 'Work without end'])
    await until(() => said(it).length > 20, 'it stops by itself')
    it.child.kill('SIGTERM')
    await it.end
  },
  'it can be deaf, and only force ends it': async () => {
    const it = ask([...LINES, 'Do not listen'])
    await until(() => said(it).length, 'it does not begin')
    it.child.kill('SIGTERM')
    await sleep(300)
    assert.equal(it.over, undefined)
    it.child.kill('SIGKILL')
    assert.equal((await it.end).signal, 'SIGKILL')
  },
  'it can break down without a last line': async () => {
    const it = ask([...LINES, 'Break down'])
    assert.equal((await it.end).code, 7)
    assert.deepEqual(said(it), ['I begin.'])
    assert(!it.lines().some((l) => l.type === 'result'))
  },
  'what it does not know, it refuses': async () => {
    const [words, option, verbose] = [ask([...LINES, 'Something else']), ask([...LINES, '--nonsense', 'Turn tighter']), ask(['-p', '--output-format', 'stream-json', 'Turn tighter'])]
    assert.equal((await words.end).code, 1)
    assert.match(words.err, /no script/)
    assert.equal((await option.end).code, 1)
    assert.match(option.err, /--nonsense/)
    assert.equal((await verbose.end).code, 1)
    assert.match(verbose.err, /requires --verbose/)
    assert.throws(() => falseHelper({ Wrong: [{ dance: true }] }), /dance/)
  },
})
