// Row 3.9: several people have accounts and work together in workspaces. What belongs to others is not there for anybody else, and nobody uses what belongs to whoever runs the server.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { git } from './game.mjs'
import { folder, forgive, shoot, soundFor, start, until, visit, walk } from './kit.mjs'
import { ask, bring } from './part.mjs'

let studio
let ada
let game
const bob = {}
const eve = {}
const mallory = {}
let version

/** What somebody can do beside their page. */
const as = async (page, home = studio.home) => {
  const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ')
  const { csrf } = await (await fetch(`${home}/api/me`, { headers: { cookie } })).json()
  return { home, headers: { cookie, 'x-csrf-token': csrf } }
}
const refused = (who, status, method, path, body) => assert.rejects(ask(who, method, path, body), (error) => error.message.includes(`: ${status} `), `${method} ${path} is not ${status}`)
const inviteIn = async (page, email, role) => {
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByLabel('What they may do').selectOption({ label: role })
  await page.getByRole('button', { name: 'Invite', exact: true }).click()
  await page.getByText(`Send this link to ${email}`).waitFor()
  return page.locator('.command').innerText()
}
const join_ = async (link, name) => {
  const page = await visit()
  await page.goto(link)
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Choose a password').fill('a house on a hill')
  await page.getByRole('button', { name: 'Make an account' }).click()
  await page.getByRole('button', { name: `Join as ${name}` }).click()
  await page.getByText('Three Embers').first().waitFor()
  return page
}

// A repository at GitHub that opens only for whoever has the login of the server.
const settings = folder('settings')
mkdirSync(join(settings, 'bin'))
const asked = []
let closed
const github = async (from) => {
  // For every Git of the studio GitHub is on this computer, as an administrator could say it for the whole system.
  const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim()
  writeFileSync(join(settings, 'git-here'), `#!/bin/sh\nGIT_CONFIG_SYSTEM='${join(settings, 'system')}' exec '${real}' "$@"\n`, { mode: 0o755 })
  renameSync(join(settings, 'git-here'), join(settings, 'bin/git'))
  const repository = join(mkdtempSync(join(tmpdir(), 'studio-closed-')), 'game.git')
  git(from, 'clone', '--quiet', '--bare', from, repository)
  git(repository, 'update-server-info')
  closed = createServer((req, res) => {
    asked.push(req.headers.authorization ?? 'nobody')
    if (req.headers.authorization !== `Basic ${btoa('you:secret')}`) return res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="GitHub"' }).end()
    try {
      res.end(readFileSync(join(repository, new URL(req.url, 'http://x').pathname.replace('/you/game', ''))))
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((done) => closed.listen(0, '127.0.0.1', done))
  const at = `127.0.0.1:${closed.address().port}`
  mkdirSync(join(settings, 'git'))
  writeFileSync(join(settings, 'system'), `[url "http://${at}/you/"]\n\tinsteadOf = https://github.com/you/\n[credential]\n\thelper = store\n`)
  writeFileSync(join(settings, 'git/config'), '')
  writeFileSync(join(settings, 'git/credentials'), `http://you:secret@${at.replace(':', '%3a')}\n`, { mode: 0o600 })
}

await walk({
  'whoever runs it invites somebody, and gets a link to send': async () => {
    ;({ studio, page: ada, folder: game } = await bring({
      mode: 'serve',
      script: join(import.meta.dirname, 'scripts/unfinished.mjs'),
      env: { TRUST_PEOPLE: '1', SIGNUP_ALLOW: 'mallory@yard.test', PATH: `${join(settings, 'bin')}:${process.env.PATH}`, XDG_CONFIG_HOME: settings },
    }))
    await github(game)
    await ada.goto(studio.home)
    await ada.getByRole('navigation').getByRole('link', { name: 'People' }).click()
    bob.link = await inviteIn(ada, 'bob@yard.test', 'Editor')
    assert.match(bob.link, new RegExp(`^${studio.home}/join/\\w+$`))
    await soundFor(ada, 'People')
    await shoot(ada, 'people-invite')
    eve.link = await inviteIn(ada, 'eve@yard.test', 'Viewer')
  },
  'the link makes an account for that address only, and then has ended': async () => {
    const secret = bob.link.split('/').at(-1)
    await refused({ home: studio.home }, 422, 'POST', '/signup', { email: 'somebody@yard.test', name: 'X', password: 'a house on a hill', invitation: secret })
    await refused({ home: studio.home }, 422, 'POST', '/signup', { email: 'bob@yard.test', name: 'X', password: 'a house on a hill' })
    const early = await visit()
    await early.goto(bob.link)
    await early.getByText('bob@yard.test').waitFor()
    await soundFor(early, 'An invitation')
    await shoot(early, 'people-join')
    bob.page = await join_(bob.link, 'Bob')
    eve.page = await join_(eve.link, 'Eve')
    await early.reload()
    await early.getByText('This invitation has ended').waitFor()
    forgive('404')
    for (const one of [bob, eve]) one.at = await as(one.page)
    assert.equal((await ask(bob.at, 'GET', '/workspaces/home/projects'))[0].from, 'three-embers', 'others see where it lies')
    ada.at = await as(ada)
  },
  'an editor changes the game, and the others see at once who it was': async () => {
    await ada.goto(`${studio.at}/made`)
    await bob.page.goto(`${studio.at}/part/jump`)
    await bob.page.getByLabel('What should be different?').fill('Higher.')
    await bob.page.getByRole('button', { name: 'Ask', exact: true }).click()
    await bob.page.getByText('What you asked').waitFor()
    await ada.getByText(/for Bob$/).waitFor()
    await ada.getByRole('link', { name: /Jump/ }).filter({ hasText: 'Higher.' }).click()
    await ada.getByText('What Bob asked').waitFor()
    version = (await studio.whole()).versions[0].id
    // Before it began there would be nothing to show.
    await until(async () => (await studio.whole()).versions[0].steps.length > 0, 'the first step', 120_000)
    await ada.getByRole('button', { name: 'Stop and show me' }).click()
    await bob.page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 120_000 })
    await shoot(bob.page, 'people-editor')
    // A page that nobody looks at would still draw the game.
    for (const one of [ada, bob.page]) await one.goto(studio.home)
  },
  'a viewer looks, plays and writes down ideas, and changes nothing': async () => {
    const { page, at } = eve
    await page.goto(`${studio.at}/part/jump/${version}`)
    await page.getByRole('heading', { name: 'What it is made of' }).waitFor()
    for (const name of ['Put it in the game', 'Throw it away', 'Ask', 'Correct what it is made of']) assert.equal(await page.getByRole('button', { name, exact: true }).count(), 0, name)
    await shoot(page, 'people-viewer')
    await page.goto(studio.at)
    await page.getByText('You can look and play here').waitFor()
    for (const name of ['New part', 'Look at the files again', 'Take it off the list']) assert.equal(await page.getByRole('button', { name }).count(), 0, name)
    await refused(at, 403, 'POST', `/projects/${studio.id}/parts/stairs/keep`, { from: '', values: [{ name: 'pace', value: '3' }], words: 'x' })
    await refused(at, 403, 'POST', `/projects/${studio.id}/parts/jump/ask`, { from: '', words: 'x', minutes: 5 })
    for (const what of ['put', 'out', 'back', 'stop']) await refused(at, 403, 'POST', `/versions/${version}/${what}`)
    await refused(at, 403, 'POST', '/workspaces/home/projects', { from: 'https://github.com/a/b' })
    await refused(at, 403, 'POST', '/workspaces/home/invites', { email: 'x@yard.test', role: 'viewer' })
    await refused(at, 403, 'DELETE', `/projects/${studio.id}`)
    await page.goto(`${studio.at}/later`)
    await page.getByLabel('Something for later').fill('A second boat')
    await page.getByRole('button', { name: 'Add' }).click()
    await page.getByText('A second boat').waitFor()
    await ada.goto(`${studio.at}/later`)
    await ada.locator('.later').filter({ hasText: 'A second boat' }).getByText('Eve').waitFor()
  },
  'somebody else has a workspace of their own, and nothing of the others is there': async () => {
    mallory.page = await visit()
    await mallory.page.goto(studio.home)
    await mallory.page.getByText('Ask somebody here to invite you').waitFor()
    await ask({ home: studio.home }, 'POST', '/signup', { email: 'mallory@yard.test', name: 'Mallory', password: 'a house on a hill' })
    await mallory.page.getByLabel('Email').fill('mallory@yard.test')
    await mallory.page.getByLabel('Password').fill('a house on a hill')
    await mallory.page.getByRole('button', { name: 'Log in' }).click()
    await mallory.page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    mallory.at = await as(mallory.page)
    const { at } = mallory
    const idea = (await studio.whole()).ideas[0].id
    for (const [method, path, body] of [
      ['GET', '/workspaces/home'],
      ['GET', '/workspaces/home/projects'],
      ['PATCH', '/workspaces/home', { name: 'Mine' }],
      ['POST', '/workspaces/home/members', { user: 'first', role: 'viewer' }],
      ['GET', `/projects/${studio.id}`],
      ['GET', `/projects/${studio.id}/live`],
      ['POST', `/projects/${studio.id}/play`],
      ['POST', `/projects/${studio.id}/ideas`, { words: 'x' }],
      ['DELETE', `/projects/${studio.id}`],
      ['POST', `/versions/${version}/put`],
      ['POST', `/versions/${version}/say`, { words: 'x' }],
      ['POST', `/ideas/${idea}`, { state: 'gone' }],
    ])
      await refused(at, 404, method, path, body)
    await mallory.page.goto(studio.at)
    await mallory.page.getByRole('alert').waitFor()
    forgive('404')
  },
  'folders, helpers and the Git login of the server are not for them': async () => {
    const { page, at } = mallory
    const own = (await ask(at, 'GET', '/me')).workspaces
    assert.equal(own.length, 1)
    for (const from of [game, 'http://127.0.0.1:9/game', 'ssh://git@github.com/you/game', 'https://github.com.evil.test/you/game']) await refused(at, 422, 'POST', `/workspaces/${own[0].id}/projects`, { from })
    await refused(at, 403, 'GET', '/games')
    assert.deepEqual((await ask(at, 'GET', '/state')).helpers, [])
    assert((await ask(bob.at, 'GET', '/state')).helpers.includes('own'), 'who works with the owner may use the helper')
    await page.goto(`${studio.home}/open`)
    await page.getByLabel('Address').fill('https://github.com/you/game')
    await page.getByRole('button', { name: 'Open it' }).click()
    await page.getByText('can only be opened by whoever runs this studio').waitFor()
    await shoot(page, 'people-closed')
    await page.getByRole('button', { name: 'Try again' }).click()
    await until(() => asked.length > 1, 'it asks again')
    await page.getByText('can only be opened by whoever runs this studio').waitFor()
    assert.deepEqual([...new Set(asked)], ['nobody'], 'it lends the login of the server')
    // Not even when whoever runs it presses the button there.
    const theirs = (await ask(at, 'GET', `/workspaces/${own[0].id}/projects`))[0].id
    const { link } = await ask(at, 'POST', `/workspaces/${own[0].id}/invites`, { email: 'ada@yard.test', role: 'editor' })
    await ask(ada.at, 'POST', `/offers/${link.split('/').at(-1)}`)
    const before = asked.length
    await until(async () => (await ask(ada.at, 'GET', `/projects/${theirs}`)).trouble, 'it said why')
    await ask(ada.at, 'POST', `/projects/${theirs}/again`)
    await until(() => asked.length > before, 'it asks for her')
    await until(async () => (await ask(ada.at, 'GET', `/projects/${theirs}`)).trouble, 'it says why')
    assert.deepEqual([...new Set(asked)], ['nobody'], 'it lends the login of the server in the workspace of somebody else')
    const { id } = await ask(ada.at, 'POST', '/workspaces/home/projects', { from: 'https://github.com/you/game' })
    await until(async () => (await ask(ada.at, 'GET', `/projects/${id}`)).program, 'whoever runs it opens it', 60_000)
    assert(asked.some((one) => one !== 'nobody'))
  },
  'a computer that somebody connects is theirs alone': async () => {
    await ask(bob.at, 'POST', '/computers')
    const code = (await ask(bob.at, 'POST', '/computers')).code
    const got = await fetch(`${studio.home}/internal/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, name: 'bobs' }) })
    assert.equal(got.status, 200)
    assert.equal((await ask(bob.at, 'GET', '/state')).computers.length, 1)
    for (const who of [ada.at, eve.at, mallory.at]) assert.equal((await ask(who, 'GET', '/state')).computers.length, 0)
    const { id } = (await ask(bob.at, 'GET', '/state')).computers[0]
    await refused(ada.at, 404, 'DELETE', `/computers/${id}`)
  },
  'one can have several workspaces, and nobody comes along': async () => {
    await ada.goto(studio.home)
    await ada.getByRole('button', { name: /^Workspace:/ }).click()
    await shoot(ada, 'people-workspaces')
    await ada.getByRole('menuitem', { name: 'New workspace' }).click()
    await ada.getByRole('dialog').getByLabel('Name').fill('Secret games')
    await ada.getByRole('button', { name: 'Make it' }).click()
    await ada.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    await ada.getByRole('button', { name: 'Workspace: Secret games' }).waitFor()
    assert.deepEqual((await ask(bob.at, 'GET', '/me')).workspaces.map((w) => w.name), ["Ada's workspace"])
    ada.on('dialog', (d) => d.accept())
    await ada.goto(`${studio.home}/people`)
    await ada.getByRole('button', { name: 'Remove this workspace' }).click()
    await ada.getByRole('button', { name: 'Workspace: Secret games' }).waitFor({ state: 'detached' })
    assert(!(await ask(ada.at, 'GET', '/me')).workspaces.some((w) => w.name === 'Secret games'))
    await ada.goto(studio.at)
    await ada.getByRole('heading', { name: 'Three Embers' }).waitFor()
    await ada.goto(studio.home)
    await ada.getByRole('button', { name: "Workspace: Ada's workspace" }).waitFor()
  },
  'whom one takes out is out at once': async () => {
    await ada.goto(`${studio.home}/people`)
    await ada.getByLabel('What Eve may do').selectOption({ label: 'Editor' })
    await ada.getByText('Eve is Editor now.').waitFor()
    await shoot(ada, 'people')
    await ada.getByRole('button', { name: 'Take Bob out' }).click()
    await ada.getByText('bob@yard.test').waitFor({ state: 'detached' })
    await refused(bob.at, 404, 'GET', `/projects/${studio.id}`)
    await bob.page.goto(studio.home)
    await bob.page.getByRole('heading', { name: 'You are in no workspace' }).waitFor()
    await soundFor(bob.page, 'No workspace')
    forgive('404')
    closed.close()
    for (const one of [ada, bob.page, eve.page, mallory.page]) await one.context().close()
    await studio.stop()
  },
  'without the fence others can only look and play': async () => {
    const page = await visit({ width: 390, height: 844 })
    studio = await start({ mode: 'serve' })
    await page.goto(await until(() => studio.said().match(/http\S+\/welcome\/\S+/)?.[0], 'no link'))
    const { makeFirst } = await import('./owner.mjs')
    await makeFirst(page)
    await page.getByRole('button', { name: 'Make it and go in' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    await page.goto(`${studio.home}/people`)
    await page.getByText('On this server others can only look and play').waitFor()
    await soundFor(page, 'People on a phone')
    await shoot(page, 'people-phone')
    const at = await as(page)
    await refused(at, 422, 'POST', '/workspaces/home/invites', { email: 'bob@yard.test', role: 'editor' })
    await ask(at, 'POST', '/workspaces/home/invites', { email: 'bob@yard.test', role: 'viewer' })
    await studio.stop()
    forgive('ERR_')
  },
  'with GitHub set up there are no passwords, and it says who somebody is': async () => {
    // GitHub, as far as a login needs it: the page there gives a code, and the code says who it is.
    const people = { one: ['ada@yard.test', true], two: ['bob@yard.test', true], three: ['eve@yard.test', true], four: ['ada@yard.test', false] }
    const hub = createServer(async (req, res) => {
      const { pathname, searchParams } = new URL(req.url, 'http://x')
      let body = ''
      for await (const part of req) body += part
      const json = (what) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(what))
      if (pathname === '/login/oauth/access_token') {
        const given = new URLSearchParams(body.startsWith('{') ? Object.entries(JSON.parse(body)) : body)
        return given.get('client_secret') === 'hush' ? json({ access_token: given.get('code'), token_type: 'bearer' }) : json({ error: 'incorrect_client_credentials' })
      }
      const [email, verified] = people[(req.headers.authorization ?? '').split(' ')[1]] ?? []
      if (!email) return res.writeHead(401).end('{}')
      if (pathname === '/user') return json({ id: 7, login: email.split('@')[0], name: null, email: null })
      if (pathname === '/user/emails') return json([{ email, verified, primary: true }])
      res.writeHead(404).end(searchParams.toString())
    })
    await new Promise((done) => hub.listen(0, '127.0.0.1', done))
    const near = `http://127.0.0.1:${hub.address().port}`
    studio = await start({ mode: 'serve', env: { TRUST_PEOPLE: '1', GITHUB_ID: 'studio', GITHUB_SECRET: 'hush', GITHUB_LOGIN: near, GITHUB_API: near } })
    const goAs = async (page, code, name = 'Continue with GitHub') => {
      await page.context().unroute('https://github.com/**')
      await page.context().route('https://github.com/**', (route) => {
        const to = new URL(route.request().url()).searchParams
        route.fulfill({ status: 302, headers: { location: `${to.get('redirect_uri')}?code=${code}&state=${to.get('state')}` } })
      })
      await page.getByRole('button', { name }).click()
    }
    const first = await visit()
    await first.goto(studio.home)
    await first.getByText('Nobody has an account yet').waitFor()
    await shoot(first, 'people-fresh')
    await first.goto(await until(() => studio.said().match(/http\S+\/welcome\/\S+/)?.[0], 'no link'))
    await first.getByRole('button', { name: 'Continue with GitHub' }).waitFor()
    assert.equal(await first.getByLabel('Choose a password').count(), 0)
    await goAs(first, 'one')
    await first.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    const at = await as(first)
    const { user } = await ask(at, 'GET', '/me')
    assert.deepEqual([user.id, user.email], ['first', 'ada@yard.test'])
    const other = await visit()
    await other.goto(studio.home)
    await soundFor(other, 'Login with GitHub')
    await shoot(other, 'people-github')
    await goAs(other, 'two')
    await other.getByText('bob@yard.test has no invitation here.').waitFor()
    const { link } = await ask(at, 'POST', '/workspaces/home/invites', { email: 'bob@yard.test', role: 'editor' })
    await other.goto(link)
    await goAs(other, 'two')
    await other.getByRole('button', { name: /^Join as/ }).click()
    await other.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    const false_ = await visit()
    await false_.goto(studio.home)
    await goAs(false_, 'four')
    await false_.getByRole('alert').waitFor()
    assert.equal((await ask({ home: studio.home }, 'GET', '/me')).inside, false)
    await refused({ home: studio.home }, 404, 'POST', '/login', { email: 'ada@yard.test', password: 'a boat with sails' })
    assert.doesNotMatch(studio.said(), /hush/)
    // Which processes have the secret: the first one, which starts all others, and the one at the door with the shell that looks after it.
    if (process.platform === 'linux') {
      const about = readdirSync('/proc').filter((id) => /^\d+$/.test(id)).flatMap((id) => {
        try {
          return [{ id, has: readFileSync(`/proc/${id}/environ`, 'utf8').split('\0') }]
        } catch {
          return []
        }
      })
      const ours = about.filter((one) => one.has.includes(`PORT=${studio.port}`) || Number(one.id) === studio.pid || one.has.includes(`SERVER=http://127.0.0.1:${studio.port}`))
      assert(ours.length > 3, `${ours.length} processes`)
      const know = ours.filter((one) => one.has.includes('GITHUB_SECRET=hush') && Number(one.id) !== studio.pid)
      assert.deepEqual([...new Set(know.map((one) => one.has.find((v) => v.startsWith('LANE='))))], ['LANE=door'])
    }
    hub.close()
  },
})
