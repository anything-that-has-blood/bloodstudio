// Row 3.6: the finished image at an address of its own, with HTTPS from Caddy in front of it, as the README says.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import dns from 'node:dns'
import { chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { docker } from './container.mjs'
import { atEnd, folder, freePort, shoot, until, walk } from './kit.mjs'
import { PASSWORD } from './owner.mjs'

// It is always the image.
if (!process.argv.includes('--image')) process.argv.push('--image')
// Caddy signs its own certificate here, because nobody outside can reach this name.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
// Browsers know that names ending in .localhost are this computer, and not each system does.
const { lookup } = dns
dns.lookup = (name, options, done) => lookup(name.endsWith('.localhost') ? '127.0.0.1' : name, options, done)
const { apart, ask, bring, picture } = await import('./part.mjs')

const [port, inner] = [await freePort(), await freePort()]
const home = `https://studio.localhost:${port}`
const CADDY = 'caddy:2.10-alpine'
let studio
let page

const caddy = async () => {
  const made = folder('caddy')
  // The README has the same two lines, with a real name.
  writeFileSync(join(made, 'Caddyfile'), `{\n\tadmin off\n\tauto_https disable_redirects\n}\n${home} {\n\ttls internal\n\treverse_proxy 127.0.0.1:${inner}\n}\n`)
  chmodSync(made, 0o755)
  const name = `studio-try-caddy-${port}`
  docker('run', '--detach', '--name', name, '--network', 'host', '--volume', `${made}:/etc/caddy:ro`, CADDY)
  atEnd(() => spawnSync('docker', ['rm', '--force', name]))
  await until(async () => (await fetch(home).catch(() => undefined))?.status === 502, `Caddy answers: ${docker('logs', name)}`, 30_000)
}
const enter = (at, more = {}) => fetch(`${at}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json', ...more }, body: JSON.stringify({ password: 'not this one' }) })

await walk({
  'the owner comes in at the address with https': async () => {
    await caddy()
    ;({ studio, page } = await bring({ port: inner, visitor: { ignoreHTTPSErrors: true }, env: { ORIGIN: home, PROXY: 'forwarded' }, script: join(import.meta.dirname, 'scripts/unfinished.mjs') }))
    assert.match(studio.said(), new RegExp(`${home}/welcome/`))
    await page.context().clearCookies()
    await page.goto(home)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.getByText('Three Embers').first().waitFor()
    for (const one of await page.context().cookies()) assert(one.secure, `${one.name} also goes over http`)
    assert((await page.context().cookies()).some((one) => one.httpOnly))
  },
  'the game plays, closed off as without a proxy': async () => {
    await page.goto(`${home}/p/${studio.id}/part/stairs`)
    assert(await page.evaluate(() => isSecureContext))
    const still = await picture(page)
    await until(async () => apart(still, await picture(page)) > 0.5, 'the game moves', 120_000)
  },
  'what a helper does shows at once, and not when the answer ends': async () => {
    await page.goto(`${home}/p/${studio.id}/part/jump`)
    await page.getByLabel('What should be different?').fill('Higher.')
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    await page.getByText('The first step is done.').first().waitFor({ timeout: 90_000 })
    await shoot(page, 'proxy')
    await page.getByRole('button', { name: 'Stop and show me' }).first().click()
    await page.getByRole('button', { name: 'Put it in the game' }).waitFor({ timeout: 120_000 })
  },
  'a browser never goes there without https again': async () => {
    const { headers } = await fetch(home)
    assert.match(headers.get('strict-transport-security') ?? '', /max-age=\d{7,}/)
  },
  'who guesses the password must wait, whatever address they say they have, and the owner need not': async () => {
    let last
    for (let i = 0; i < 40 && last !== 429; i++) last = (await enter(home, { 'x-forwarded-for': `203.0.113.${i}` })).status
    assert.equal(last, 429, 'nobody stops them')
    // What the proxy says about somebody else.
    assert.notEqual((await enter(`http://127.0.0.1:${inner}`, { 'x-forwarded-for': '198.51.100.7' })).status, 429)
  },
  'another website gets nothing done': async () => {
    const { cookie } = studio.headers
    const answer = await fetch(`${home}/api/projects/${studio.id}`, { method: 'DELETE', headers: { cookie, origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' })
    assert.equal(answer.status, 403, await answer.text())
    assert.equal((await ask(studio, 'GET', '/projects')).length, 1)
  },
})
