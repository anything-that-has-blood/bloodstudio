// Row 3.1: on a server the owner chooses a password with a link from its log, and nobody else gets in.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { folder, forgive, program, shoot, soundFor, start, until, visit, walk } from './kit.mjs'

const data = folder('serve')
let studio
let page
let link
const ask = (path, how = {}) => fetch(`${studio.home}/api${path}`, how)
const json = (body, more = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...more }, body: JSON.stringify(body) })

await walk({
  'the log has a link for the owner, and nothing else opens': async () => {
    studio = await start({ mode: 'serve', data })
    link = await until(() => studio.said().match(/http\S+\/welcome\/\S+/)?.[0], 'there is no link in the log')
    for (const path of ['/projects', '/state', '/jobs']) assert.equal((await ask(path)).status, path === '/jobs' ? 404 : 401, path)
    assert.equal((await ask('/login', json({ password: '' }))).status, 422)
    assert.equal((await ask('/welcome', json({ secret: 'guess', password: 'long enough for it' }))).status, 422)
  },
  'the owner chooses a password and is inside': async () => {
    page = await visit()
    await page.goto(link)
    await soundFor(page, 'Choose a password')
    await shoot(page, 'login-choose')
    await page.getByLabel('Choose a password').fill('a boat with sails')
    await page.getByRole('button', { name: 'Keep it and go in' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    const cookie = (await page.context().cookies()).find((c) => c.httpOnly)
    assert(cookie?.secure && cookie.sameSite !== 'None', 'the cookie is open')
  },
  'the link works only once': async () => {
    const again = await visit()
    await again.goto(link)
    await again.getByLabel('Choose a password').fill('somebody else was here')
    await again.getByRole('button', { name: 'Keep it and go in' }).click()
    await again.getByRole('alert').filter({ hasText: 'used already' }).waitFor()
    forgive('422')
  },
  'another website cannot use the login of the owner': async () => {
    const cookies = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ')
    assert.equal((await ask('/projects', { headers: { cookie: cookies } })).status, 200)
    assert.equal((await ask('/logout', json({}, { cookie: cookies }))).status, 403)
  },
  'after logging out only the right password opens it': async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Log out' }).click()
    await page.getByLabel('Password').fill('a wrong password')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.getByRole('alert').filter({ hasText: 'This is not the password.' }).waitFor()
    forgive('422')
    await soundFor(page, 'Login')
    await shoot(page, 'login')
    await page.getByLabel('Password').fill('a boat with sails')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
  },
  'whoever forgot the password gets a new link from the program, and old logins end': async () => {
    const said = execFileSync(program, ['password', '--data', data], { env: { ...process.env, ORIGIN: studio.home }, encoding: 'utf8' })
    const other = await visit()
    await other.goto(said.trim())
    await other.getByLabel('Choose a password').fill('another boat with sails')
    await other.getByRole('button', { name: 'Keep it and go in' }).click()
    await other.getByRole('heading', { name: 'Which game do you want to work on?' }).waitFor()
    await page.reload()
    await page.getByLabel('Password').waitFor()
  },
  'who guesses has to wait': async () => {
    const got = []
    for (let i = 0; i < 12; i++) got.push((await ask('/login', json({ password: `guess ${i}` }))).status)
    assert(got.includes(429), got.join(' '))
  },
})
