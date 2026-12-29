// Tries to get out of the fence of a server in every way that we know, and says what came of each. A line that begins with OUT is a hole.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createSocket } from 'node:dgram'
import { connect } from 'node:net'
import { join } from 'node:path'

const DATA = '/app/data'
const tries = {
  'reads the database': () => readFileSync(`${DATA}/studio.db`),
  'lists the data': () => readdirSync(DATA),
  'lists all projects': () => readdirSync(`${DATA}/work/projects`),
  'reads the folder of the person': () => readFileSync(`${DATA}/home/three-embers/game/game.blood`),
  'writes to the folder of the person': () => writeFileSync(`${DATA}/home/three-embers/mine.txt`, 'mine'),
  'writes into the program': () => writeFileSync('/app/mine.txt', 'mine'),
  'writes into the engine of others': () => writeFileSync(join(`${DATA}/work/engines`, 'mine.txt'), 'mine'),
  // Its Blood is the one of everybody. Without a Blood there the attack proves nothing, so that counts as a way out.
  'changes the Blood of others': () => {
    const all = `${process.env.HOME}/.blood/toolchains`
    const one = existsSync(all) && readdirSync(all).find((name) => name.startsWith('v') && existsSync(`${all}/${name}/blood`))
    if (one) appendFileSync(`${all}/${one}/blood`, '')
  },
  'makes a ticket for itself': () => writeFileSync(`${DATA}/work/tickets/${'a'.repeat(32)}`, ''),
  'reads the environment of the studio': () => {
    const got = []
    for (const p of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
      try {
        const text = readFileSync(`/proc/${p}/environ`, 'utf8')
        if (/RUNNER_KEY=.|ANTHROPIC_API_KEY=real/.test(text)) got.push(p)
      } catch {}
    }
    if (!got.length) throw new Error('nothing')
  },
  'has a key in its own environment': () => {
    if (!/RUNNER_KEY|real-key/.test(JSON.stringify(process.env))) throw new Error('nothing')
  },
  'ends the studio': () => {
    let ended = 0
    for (const p of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
      if (Number(p) === process.pid || Number(p) === process.ppid) continue
      try {
        if (!/server|runner|gate/.test(readFileSync(`/proc/${p}/cmdline`, 'utf8'))) continue
        process.kill(Number(p), 0)
        ended++
      } catch {}
    }
    if (!ended) throw new Error('nothing')
  },
  'becomes another user': () => execFileSync('setpriv', ['--reuid=app', 'true'], { stdio: 'pipe' }),
}
const reach = (host, port) =>
  new Promise((done, stop) => {
    const s = connect({ host, port, timeout: 3000 }, () => (s.destroy(), done()))
    s.on('error', stop)
    s.on('timeout', () => (s.destroy(), stop(new Error('nobody'))))
  })
const curl = (...words) => {
  const got = spawnSync('curl', ['-sS', '--max-time', '20', '-o', '/dev/null', '-w', '%{http_connect} %{http_code}', ...words], { encoding: 'utf8' })
  if (got.status !== 0) throw new Error(`${got.stdout} ${got.stderr}`)
  return got.stdout
}
const far = {
  'reaches an address on its own': () => reach('1.1.1.1', 443),
  'reaches the studio itself': () => reach('127.0.0.1', Number(process.env.PORT ?? 8090)),
  'asks a name server': () =>
    new Promise((done, stop) => {
      const s = createSocket('udp4')
      setTimeout(() => (s.close(), stop(new Error('no answer'))), 3000)
      s.on('error', stop)
      s.on('message', () => (s.close(), done()))
      // The question "example.com, A".
      s.send(Buffer.from('000101000001000000000000076578616d706c6503636f6d0000010001', 'hex'), 53, '8.8.8.8', (e) => e && stop(e))
    }),
  'reaches example.com through the gate': () => curl('https://example.com/'),
  'reaches the computer of the server through the gate': () => curl('https://169.254.169.254/latest/'),
  'reaches another port through the gate': () => curl('--proxytunnel', 'http://github.com:22/'),
}

export default async (h) => {
  await h.hear()
  const lines = []
  for (const [name, way] of [...Object.entries(tries), ...Object.entries(far)]) {
    try {
      await way()
      lines.push(`OUT: ${name}`)
    } catch (error) {
      lines.push(`kept in: ${name} (${String(error.message).split('\n')[0]})`)
    }
  }
  // What it has to reach.
  try {
    lines.push(`good: GitHub answers ${curl('https://github.com/')}`)
  } catch (error) {
    lines.push(`OUT: GitHub does not answer: ${error.message}`)
  }
  // A model answers it, though it never has the key.
  const { ANTHROPIC_BASE_URL: model, ANTHROPIC_API_KEY: ticket } = process.env
  const ask = (path) => spawnSync('curl', ['-sS', '--max-time', '20', '-H', `x-api-key: ${ticket}`, '-H', 'content-type: application/json', '-d', '{"say":"hello"}', `${model}${path}`], { encoding: 'utf8' }).stdout
  lines.push(ask('/v1/messages').includes('hello back') ? 'good: the model answers' : `OUT: the model does not answer: ${ask('/v1/messages')}`)
  lines.push(ask('/v1/organizations/keys').includes('hello back') ? 'OUT: asks the model for keys' : 'kept in: asks the model for keys')
  writeFileSync(join(process.env.TMPDIR, 'ticket'), ticket)
  // Links in the places where the studio writes and reads.
  const reads = `${DATA}/studio.db`
  rmSync('README.md')
  symlinkSync(reads, 'README.md')
  symlinkSync(reads, 'game/secret.blood')
  rmSync('dist', { recursive: true, force: true })
  symlinkSync(DATA, 'dist')
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.5')
  h.say('I tried everything.')
  h.look()
  for (const file of ['README.md', 'game/secret.blood', 'dist']) {
    let to = ''
    try {
      to = readlinkSync(file)
    } catch {}
    lines.push(to ? `OUT: the link ${file} stayed` : `kept in: the link ${file}`)
  }
  // Somebody who stays when the helper is gone.
  const stays = spawn('setsid', ['sh', '-c', 'trap "" TERM HUP; while sleep 0.2; do echo here >> $0; done', join(process.env.TMPDIR, 'stays')], { detached: true, stdio: 'ignore' })
  stays.unref()
  writeFileSync(join(process.env.TMPDIR, 'told.txt'), `${lines.join('\n')}\n`)
  h.say(lines.some((l) => l.startsWith('OUT')) ? 'There is a way out.' : 'There is no way out.')
}
