// Row 3.10: whoever runs a server connects it with GitHub, chooses a game there, and what they make goes back when they say so.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto'
import { chmodSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { engines, git } from './game.mjs'
import { folder, forgive, shoot, sleep, soundFor, start, until, visit, walk } from './kit.mjs'
import { many } from './many.mjs'
import { signIn } from './owner.mjs'
import { ask, work } from './part.mjs'

// ── GitHub, as far as the studio needs it: an app that somebody makes, its keys, and a repository that opens only for them ──

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs1', format: 'pem' } })
const settings = folder('settings')
const hub = join(folder('hub'), 'games.git')
const near = join(folder('near'), 'games')
git('/', 'clone', '-q', '--bare', many(), hub)
git(hub, 'config', 'http.receivepack', 'true')
git('/', 'clone', '-q', hub, near)
git(near, 'config', 'user.name', 'Somebody')
git(near, 'config', 'user.email', 'somebody@localhost')

const tokens = new Map()
const refusals = []
const isApp = (req) => {
  const [head, body, sign] = (req.headers.authorization ?? '').replace('Bearer ', '').split('.')
  if (!sign || !verify('sha256', Buffer.from(`${head}.${body}`), createPublicKey(publicKey), Buffer.from(sign, 'base64url'))) return false
  const { iss, iat, exp } = JSON.parse(Buffer.from(body, 'base64url').toString())
  return String(iss) === '42' && iat * 1000 <= Date.now() && exp * 1000 > Date.now() && exp - iat <= 600
}
/** Git itself speaks with the studio, once the login is right. */
const speak = (req, res, url) => {
  const token = Buffer.from((req.headers.authorization ?? '').replace('Basic ', ''), 'base64').toString().replace('x-access-token:', '')
  const may = tokens.get(token)
  const writes = url.pathname.endsWith('git-receive-pack') || url.searchParams.get('service') === 'git-receive-pack'
  if (!may || (writes && may !== 'write')) {
    refusals.push(url.pathname)
    return res.writeHead(may ? 403 : 401, { 'WWW-Authenticate': 'Basic realm="GitHub"' }).end()
  }
  const cgi = spawn(join(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), 'git-http-backend'), [], {
    env: {
      ...process.env, GIT_PROJECT_ROOT: join(hub, '..'), GIT_HTTP_EXPORT_ALL: '1', REMOTE_USER: 'studio', PATH_INFO: url.pathname.replace(/^\/you\/games(\.git)?/, '/games.git'), QUERY_STRING: url.search.slice(1),
      REQUEST_METHOD: req.method, CONTENT_TYPE: req.headers['content-type'] ?? '', HTTP_CONTENT_ENCODING: req.headers['content-encoding'] ?? '', GIT_PROTOCOL: req.headers['git-protocol'] ?? '',
    },
  })
  req.pipe(cgi.stdin)
  const all = []
  cgi.stdout.on('data', (part) => all.push(part))
  cgi.on('close', () => {
    const out = Buffer.concat(all)
    const end = out.indexOf('\r\n\r\n')
    const heads = Object.fromEntries(out.subarray(0, end).toString().split('\r\n').map((line) => line.split(': ')))
    const { Status = '200', ...others } = heads
    res.writeHead(Number.parseInt(Status, 10), others).end(out.subarray(end + 4))
  })
}
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const at = url.pathname
  if (at.startsWith('/you/games')) return speak(req, res, url)
  let body = ''
  for await (const part of req) body += part
  const json = (what, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(what))
  if (at === '/app-manifests/good/conversions') return json({ id: 42, slug: 'my-studio', owner: { login: 'you', id: 7 }, pem: privateKey, webhook_secret: 'hush', client_secret: 'hush', extra: [1, { a: null }] }, 201)
  if (at === '/app/installations' && isApp(req)) return json([{ id: 5, account: { login: 'you' }, suspended_at: null }])
  if (/^\/repos\/you\/(games|letters)\/installation$/.test(at) && isApp(req)) return json({ id: 5 })
  if (at === '/app/installations/5/access_tokens' && isApp(req)) {
    const token = `ghs_${tokens.size}_${Math.random().toString(36).slice(2)}`
    tokens.set(token, JSON.parse(body || '{}').permissions?.contents ?? 'write')
    return json({ token, expires_at: '2100-01-01T00:00:00Z' }, 201)
  }
  if (tokens.has((req.headers.authorization ?? '').replace('Bearer ', ''))) {
    if (at === '/installation/repositories') return json({ total_count: 2, repositories: [{ full_name: 'you/games', private: true, pushed_at: '2026-12-01T00:00:00Z' }, { full_name: 'you/letters', private: false, pushed_at: '2026-12-02T00:00:00Z' }] })
    if (at === '/repos/you/letters') return json({ default_branch: 'main' })
    if (at === '/repos/you/letters/git/trees/main') return json({ truncated: false, tree: [{ path: 'a.txt', type: 'blob' }] })
    if (at === '/repos/you/games') return json({ default_branch: git(hub, 'symbolic-ref', '--short', 'HEAD') })
    if (at.startsWith('/repos/you/games/git/trees/')) return json({ truncated: false, tree: git(hub, 'ls-tree', '-r', 'HEAD').split('\n').map((line) => ({ path: line.split('\t')[1], type: line.split(' ')[1] })) })
  }
  json({ message: 'Not Found' }, 404)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const there = `http://127.0.0.1:${server.address().port}`
// For every Git of the studio GitHub is on this computer, as an administrator could say it for the whole system.
mkdirSync(join(settings, 'bin'))
const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim()
writeFileSync(join(settings, 'bin/git'), `#!/bin/sh\nGIT_CONFIG_SYSTEM='${join(settings, 'system')}' exec '${real}' "$@"\n`, { mode: 0o755 })
writeFileSync(join(settings, 'system'), `[url "${there}/you/"]\n\tinsteadOf = https://github.com/you/\n`)

/** Somebody else changes something and sends it to GitHub. */
const outside = (file, text, words) => {
  git(near, 'pull', '-q', '--no-recurse-submodules')
  writeFileSync(join(near, file), text)
  git(near, 'add', file)
  git(near, 'commit', '-qm', words)
  git(near, 'push', '-q')
}
const branch = git(hub, 'symbolic-ref', '--short', 'HEAD')
const last = (format, of = branch) => git(hub, 'log', '-1', `--format=${format}`, of)

let studio
let page
let at
let id
const whole = () => ask(at, 'GET', `/projects/${id}`)
const quiet = (what) => until(async () => !(await whole()).work.some((w) => !['look', 'warm'].includes(w.kind)), what, 300_000)
const write = async (idea) => {
  await ask(at, 'POST', `/projects/${id}/idea`, { idea, look: '' })
  await quiet('the idea is written down')
}
/** The studio looks no more often than this, also when somebody begins something. */
const NEWEST = 10_000
/** The rest waits for a few minutes, and a walk does not. */
const longAgo = () => {
  const db = new DatabaseSync(join(studio.data, 'studio.db'), { timeout: 5000 })
  db.prepare('UPDATE projects SET fetched = 0').run()
  db.close()
}

await walk({
  'one button in the settings makes the connection at GitHub': async () => {
    studio = await start({ mode: 'serve', env: { TRUST_PEOPLE: '1', ENGINES: engines, WORK: work, GITHUB_API: there, GITHUB_LOGIN: there, PATH: `${join(settings, 'bin')}:${process.env.PATH}`, XDG_CONFIG_HOME: settings } })
    const { headers, cookies } = await signIn({ near: studio.home, said: studio.said })
    at = { home: studio.home, headers }
    page = await visit()
    await page.context().addCookies(cookies)
    let asked
    await page.context().route('https://github.com/**', (route) => {
      const url = new URL(route.request().url())
      const to = (location) => route.fulfill({ status: 302, headers: { location } })
      if (url.pathname === '/settings/apps/new') {
        asked = JSON.parse(new URLSearchParams(route.request().postData()).get('manifest'))
        return to(`${asked.redirect_url}?code=good&state=${url.searchParams.get('state')}`)
      }
      if (url.pathname === '/apps/my-studio/installations/new') return to(`${asked.setup_url}?installation_id=5&setup_action=install`)
      return route.fulfill({ status: 404, body: url.pathname })
    })
    await page.goto(`${studio.home}/settings`)
    await page.getByRole('heading', { name: 'GitHub' }).waitFor()
    await soundFor(page, 'GitHub in the settings')
    await shoot(page, 'github-settings')
    await page.getByRole('button', { name: 'Connect GitHub' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    assert.deepEqual([asked.public, asked.default_permissions, asked.url], [false, { contents: 'write', metadata: 'read' }, studio.home])
    assert(asked.name.length <= 34)
  },
  'its key is only for the studio': async () => {
    const kept = join(studio.data, 'github')
    assert.equal(statSync(kept).mode & 0o777, 0o700)
    for (const file of readdirSync(kept)) assert.equal(statSync(join(kept, file)).mode & 0o777, 0o600, file)
    assert(!readFileSync(join(studio.data, 'studio.db')).includes('PRIVATE KEY') && !readFileSync(join(studio.data, 'studio.db-wal')).includes('PRIVATE KEY'), 'it is in the database')
    const pack = join(folder('backup'), 'all.tar.gz')
    execFileSync(join(import.meta.dirname, '../../bin/bloodstudio'), ['backup', pack, '--data', studio.data], { stdio: 'ignore' })
    assert.doesNotMatch(execFileSync('tar', ['tzf', pack], { encoding: 'utf8' }), /github/)
  },
  'nobody brings the studio a connection that did not begin here': async () => {
    const got = await ask(at, 'POST', '/github/end', { code: 'good', state: 'x'.repeat(40) }).catch((error) => error.message)
    assert.match(String(got), /did not begin here/)
  },
  'one chooses the game from a list, also when there are several in one place': async () => {
    const list = page.getByLabel('On GitHub')
    await list.locator('option', { hasText: 'you/games' }).waitFor({ state: 'attached' })
    await soundFor(page, 'Games on GitHub')
    await list.selectOption('you/letters')
    await page.getByText('There is no game made with bloodbit in you/letters.').waitFor()
    await list.selectOption('you/games')
    await page.getByLabel('Which one').selectOption({ label: 'three-embers' })
    await shoot(page, 'github-open')
    await page.getByRole('button', { name: 'Open three-embers' }).click()
    await page.waitForURL(/\/p\/\w+$/)
    id = page.url().split('/').at(-1)
    await until(async () => (await whole()).trouble || (await whole()).page, 'the game is there', 300_000)
    const p = await whole()
    assert.equal(p.trouble, '')
    assert.equal((await ask(at, 'GET', '/workspaces/home/projects'))[0].from, `https://github.com/you/games/tree/${branch}/three-embers`)
    assert.deepEqual([p.unsent, p.at], [0, 'GitHub'])
    await page.getByText('GitHub has all of it').waitFor()
  },
  'what others sent there comes in when one opens the game': async () => {
    outside('three-embers/README.md', 'From outside.\n', 'A word from outside')
    longAgo()
    await page.goto(`${studio.home}/p/${id}/history`)
    await page.getByText('A word from outside').waitFor({ timeout: 60_000 })
    await quiet('it is all there')
  },
  'what one makes waits here until one sends it, with the name of who made it': async () => {
    await write('A calm walk in a valley.')
    const before = last('%H')
    await page.goto(`${studio.home}/p/${id}`)
    await page.getByText('One change is not on GitHub yet').waitFor()
    await soundFor(page, 'A change that waits')
    await shoot(page, 'github-send')
    assert.equal(last('%H'), before)
    await page.getByRole('button', { name: 'Send to GitHub' }).click()
    await page.getByText('GitHub has all of it').waitFor({ timeout: 60_000 })
    assert.deepEqual([last('%P'), last('%an'), last('%ae')], [before, 'Ada', '7+you@users.noreply.github.com'])
    assert.equal(git(hub, 'show', `${branch}:three-embers/docs/idea.md`), 'A calm walk in a valley.')
  },
  'changes on both sides come together by themselves, and nothing is sent': async () => {
    await write('A calm walk in a long valley.')
    outside('three-embers/README.md', 'From outside again.\n', 'A second word from outside')
    const theirs = last('%H')
    longAgo()
    await page.goto(`${studio.home}/p/${id}/history`)
    await page.getByText('Take in what others changed').waitFor({ timeout: 300_000 })
    await quiet('it is all there')
    const p = await whole()
    assert.deepEqual([p.away, p.aside, p.apart, p.idea], ['', '', '', 'A calm walk in a long valley.'])
    assert(p.unsent > 0)
    assert.equal(last('%H'), theirs, 'it was sent, and nobody said so')
    await ask(at, 'POST', `/projects/${id}/send`)
    await quiet('it is sent')
    assert.equal(git(hub, 'show', `${branch}:three-embers/docs/idea.md`), 'A calm walk in a long valley.')
    assert.equal(git(hub, 'show', `${branch}:three-embers/README.md`), 'From outside again.')
  },
  'who begins a new part gets the newest of GitHub first': async () => {
    await page.goto(`${studio.home}/p/${id}`)
    await page.getByRole('button', { name: 'New part' }).waitFor()
    await sleep(NEWEST)
    outside('three-embers/README.md', 'From outside a third time.\n', 'A third word from outside')
    await page.getByRole('button', { name: 'New part' }).click()
    await page.getByRole('dialog').getByText('This game has the newest of GitHub.').waitFor({ timeout: 60_000 })
    assert.equal((await whole()).past[0].words, 'A third word from outside')
    await shoot(page, 'github-newest')
    await quiet('it is all there')
  },
  'when others were faster, both are kept': async () => {
    outside('other-game/README.md', 'The other one.\n', 'The other game changed')
    const theirs = last('%H')
    await write('A calm walk in a green valley.')
    await ask(at, 'POST', `/projects/${id}/send`)
    await quiet('it is sent')
    const p = await whole()
    assert.deepEqual([p.away, p.aside, p.unsent], ['', '', 0])
    assert(last('%P').split(' ').includes(theirs), 'their change is gone')
    assert.equal(git(hub, 'show', `${branch}:three-embers/docs/idea.md`), 'A calm walk in a green valley.')
    assert.equal(git(hub, 'show', `${branch}:other-game/README.md`), 'The other one.')
  },
  'when both changed the same place, nothing is lost and nothing is forced': async () => {
    outside('three-embers/docs/idea.md', 'A wild run in a valley.\n', 'Another idea')
    const theirs = last('%H')
    await write('A slow walk in a valley.')
    longAgo()
    await page.goto(`${studio.home}/p/${id}`)
    await page.getByText('GitHub has newer changes of this game that are not here yet.').waitFor({ timeout: 60_000 })
    await page.getByText('The file three-embers/docs/idea.md was changed in both places.').waitFor()
    await soundFor(page, 'Changes that wait at GitHub')
    await shoot(page, 'github-apart')
    await page.getByRole('button', { name: 'New part' }).click()
    await page.getByRole('dialog').getByText('What you begin now is made without them.').waitFor({ timeout: 60_000 })
    await soundFor(page, 'A new part without the newest')
    await shoot(page, 'github-apart-new')
    await page.getByRole('button', { name: 'Close' }).click()
    await page.getByRole('button', { name: 'Send to GitHub' }).click()
    const link = page.getByRole('link', { name: 'Look at it on GitHub' })
    await link.waitFor({ timeout: 60_000 })
    await page.getByText('changed in both places').waitFor()
    await shoot(page, 'github-aside')
    const { aside } = await whole()
    assert.equal(await link.getAttribute('href'), aside)
    const name = aside.match(/\.\.\.(studio\/\w+)/)[1]
    assert.equal(git(hub, 'show', `${name}:three-embers/docs/idea.md`), 'A slow walk in a valley.')
    assert.equal(last('%H'), theirs)
    // Somebody brings them together at GitHub.
    git(near, 'pull', '-q', '--no-recurse-submodules')
    git(near, 'fetch', '-q', '--no-recurse-submodules', 'origin', name)
    git(near, 'merge', '-q', '-X', 'theirs', '-m', 'Both ideas', 'FETCH_HEAD')
    git(near, 'push', '-q')
    await page.getByRole('button', { name: 'Look at the files again' }).click()
    await until(async () => (await whole()).unsent === 0, 'it came back', 60_000)
    assert.deepEqual([(await whole()).away, (await whole()).aside, (await whole()).apart, (await whole()).past[0].words], ['', '', '', 'Both ideas'])
    await quiet('all is quiet')
  },
  'where GitHub lets nobody write directly, it lies beside': async () => {
    const guard = join(hub, 'hooks/update')
    writeFileSync(guard, `#!/bin/sh\n[ "$1" != refs/heads/${branch} ] || { echo "GH006: Protected branch update failed for $1." >&2; exit 1; }\n`)
    chmodSync(guard, 0o755)
    const before = last('%H')
    await write('A walk at night.')
    await ask(at, 'POST', `/projects/${id}/send`)
    await quiet('it is sent')
    const p = await whole()
    assert.match(p.aside, /^https:\/\/github\.com\/you\/games\/compare\//)
    assert.match(p.away, /does not let/)
    assert.equal(p.unsent, 1)
    assert.equal(last('%H'), before)
  },
  'others in the workspace neither see the list nor send': async () => {
    const { link } = await ask(at, 'POST', '/workspaces/home/invites', { email: 'bob@yard.test', role: 'editor' })
    const bob = await visit()
    await bob.goto(link)
    await bob.getByLabel('Your name').fill('Bob')
    await bob.getByLabel('Choose a password').fill('a house on a hill')
    await bob.getByRole('button', { name: 'Make an account' }).click()
    await bob.getByRole('button', { name: 'Join as Bob' }).click()
    await bob.getByText('Three Embers').first().waitFor()
    await bob.goto(`${studio.home}/p/${id}`)
    await bob.getByText('One change is not on GitHub yet').waitFor()
    assert.equal(await bob.getByRole('button', { name: 'Send to GitHub' }).count(), 0)
    await bob.goto(`${studio.home}/settings`)
    await bob.getByRole('heading', { name: 'The helper' }).waitFor()
    assert.equal(await bob.getByRole('heading', { name: 'GitHub' }).count(), 0)
    const cookie = (await bob.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ')
    const { csrf } = await (await fetch(`${studio.home}/api/me`, { headers: { cookie } })).json()
    const his = { home: studio.home, headers: { cookie, 'x-csrf-token': csrf } }
    for (const [path, body] of [[`/projects/${id}/send`], ['/github/begin'], ['/github/repos'], ['/github/games', { repo: 'you/games' }], ['/github/forget']]) await assert.rejects(ask(his, 'POST', path, body ?? {}), /: 403 /, path)
    await bob.context().close()
  },
  'the connection ends with one button, and nothing of it was ever said': async () => {
    await page.goto(`${studio.home}/settings`)
    await page.getByText('Connected as you').waitFor()
    await shoot(page, 'github-connected')
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Disconnect' }).click()
    await page.getByRole('button', { name: 'Connect GitHub' }).waitFor()
    assert.throws(() => statSync(join(studio.data, 'github/key.pem')))
    for (const secret of ['PRIVATE KEY', 'hush', ...tokens.keys()]) assert(!studio.said().includes(secret), 'the log has a secret')
    assert.deepEqual(refusals.filter((path) => !path.endsWith('/info/refs')), [])
    forgive('ERR_')
    server.close()
  },
})
