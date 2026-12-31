// Row 2.7: people also change the game with programs of their own. The studio sees it, takes it in, and never loses or hides any of it.
import assert from 'node:assert/strict'
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { engines, git } from './game.mjs'
import { folder as place, forgive, shoot, sleep, soundFor, start, until, visit, walk } from './kit.mjs'
import { many } from './many.mjs'
import { ask, bring, work } from './part.mjs'

let studio
let page
let folder
let first
const at = (path) => join(folder, path)
const text = (path) => readFileSync(at(path), 'utf8')
const write = (path, words) => {
  mkdirSync(join(at(path), '..'), { recursive: true })
  writeFileSync(at(path), words)
}
/** What somebody commits in another program. */
const commit = (words, ...files) => {
  git(folder, 'add', '--', ...files)
  git(folder, 'commit', '-qm', words)
  return git(folder, 'rev-parse', 'HEAD')
}
const post = (path, body = {}) => ask(studio, 'POST', `/projects/${studio.id}${path}`, body)
const quiet = async () => {
  await until(async () => (await studio.whole()).work.length === 0, 'all work is done', 200_000)
  return studio.whole()
}
/** What the studio knows of the folder. Nobody asks it to look: the open page does. */
const outside = (is, what) => until(async () => { const p = await studio.whole(); return is(p.outside, p) && p }, what, 30_000)
const away = () => page.goto('about:blank')
const count = () => Number(git(folder, 'rev-list', '--count', 'HEAD'))
const keep = async (value) => {
  const { id } = await post('/parts/stairs/keep', { from: '', values: [{ name: 'pace', value }], words: `pace ${value}` })
  await quiet()
  return id
}
const version = async (id) => (await studio.whole()).versions.find((v) => v.id === id)

await walk({
  'a commit made with another program comes in by itself, and the page says so': async () => {
    ;({ studio, page, folder } = await bring())
    page.on('dialog', (d) => d.accept())
    first = git(folder, 'rev-parse', 'HEAD')
    await page.goto(studio.at)
    await page.getByRole('heading', { name: 'Three Embers' }).waitFor()
    write('docs/strange.html', '<script>window.bad = 1</script><img src=x onerror="window.bad = 2"><b>bold</b>\n')
    write('docs/long.txt', 'a line of a long file\n'.repeat(40_000))
    write('docs/a b/ä#?.bin', Buffer.from([1, 2, 0, 255, 254]))
    commit('Three files from my editor', 'docs')
    await page.getByText('“Three files from my editor” came in from outside.').waitFor({ timeout: 30_000 })
    await page.getByRole('link', { name: 'History', exact: true }).click()
    const line = page.getByRole('listitem').filter({ hasText: 'Three files from my editor' })
    await line.getByText('made outside').waitFor()
    await quiet()
  },
  'nothing is asked again and again when nothing changed': async () => {
    let asked = 0
    const hear = (r) => { if (r.method() === 'GET' && r.url().endsWith(`/projects/${studio.id}`)) asked++ }
    page.on('request', hear)
    await sleep(14_000)
    page.off('request', hear)
    assert(asked <= 1, `the page loaded the project ${asked} times`)
  },
  'the page Source has the files, and shows text as text': async () => {
    await page.getByRole('link', { name: /^Source/ }).click()
    await page.getByRole('heading', { name: 'All files' }).waitFor()
    await page.getByText(folder).waitFor()
    await page.getByText('Nothing. The history has all that is in the folder.').waitFor()
    await page.getByRole('link', { name: /^docs/ }).click()
    await page.getByRole('link', { name: /strange\.html/ }).click()
    await page.getByRole('region', { name: 'docs/strange.html' }).getByText('<script>window.bad = 1</script>').waitFor()
    assert.equal(await page.evaluate(() => window.bad), undefined, 'a file of the game ran in the page')
    await soundFor(page, 'A file')
    await page.getByRole('link', { name: 'Back' }).click()
    await page.getByRole('link', { name: /long\.txt/ }).click()
    await page.getByText('This is too much to show here. The file has 880.0 kB.').waitFor()
    await page.goBack()
    await page.getByRole('link', { name: /^a b/ }).click()
    await page.getByRole('link', { name: /ä#\?\.bin/ }).click()
    await page.getByText('This is no text, so there is nothing to read here. It has 5 bytes.').waitFor()
    await page.goto(`${studio.at}/source/files/game/game.blood`)
    await page.getByText('const WALK: f32').waitFor()
    await shoot(page, 'source-file')
  },
  'no address leads out of the game': async () => {
    write('secret-link', '')
    rmSync(at('secret-link'))
    symlinkSync('/etc/hosts', at('secret-link'))
    commit('A link', 'secret-link')
    await outside((_, p) => p.past[0].words === 'A link', 'the link came in')
    const read = (path, loose = '') => ask(studio, 'GET', `/projects/${studio.id}/files?path=${encodeURIComponent(path)}${loose}`)
    assert.equal((await read('secret-link')).text, '/etc/hosts', 'a link was followed')
    for (const bad of ['/etc/hosts', '../../../../etc/hosts', '.git/config', 'game/../.git/config', '.GIT/config', '--help', ':(top)', 'game', 'secret-link/x']) for (const loose of ['', '&loose=yes']) {
      const got = await read(bad, loose)
      assert.match(got.error ?? "", /no such file|not changed any more/, `${bad}: ${JSON.stringify(got).slice(0, 300)}`)
    }
    git(folder, 'rm', '-q', 'secret-link')
    git(folder, 'commit', '-qm', 'No link')
    await outside((_, p) => p.past[0].words === 'No link', 'the link is gone')
    await quiet()
  },
  'what is only in the folder is shown, and one button keeps it': async () => {
    appendFileSync(at('README.md'), 'My own words.\n<b>as text</b>\n')
    write('docs/new idea.md', 'A boat.\n')
    rmSync(at('docs/long.txt'))
    write('dist/built.txt', 'nobody keeps this\n')
    await page.goto(studio.at)
    await page.getByText('3 files in the folder are changed and not kept yet.').waitFor({ timeout: 30_000 })
    await shoot(page, 'source-overview')
    await page.getByRole('link', { name: 'Look at them' }).click()
    await page.locator('.loose li').nth(2).waitFor()
    assert.deepEqual((await page.locator('.loose li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).sort(), ['README.md changed', 'docs/long.txt deleted', 'docs/new idea.md new'])
    await soundFor(page, 'Source')
    await shoot(page, 'source')
    await page.getByRole('link', { name: /README\.md changed/ }).click()
    await page.getByText('+<b>as text</b>').waitFor()
    await shoot(page, 'source-change')
    await page.getByRole('link', { name: 'Back' }).click()
    await page.getByRole('link', { name: /new idea\.md/ }).click()
    await page.getByText('+A boat.').waitFor()
    await page.getByRole('link', { name: 'Back' }).click()
    const button = page.getByRole('button', { name: 'Keep these changes' })
    assert(await button.isDisabled(), 'it can be kept without words')
    await page.getByLabel('What you changed').fill('A boat, and my words')
    const [before, words] = [count(), text('README.md')]
    await button.click()
    await page.getByText('Nothing. The history has all that is in the folder.').waitFor({ timeout: 30_000 })
    assert.equal(count(), before + 1)
    assert.equal(git(folder, 'log', '-1', '--format=%s %an'), 'A boat, and my words Somebody')
    assert.equal(git(folder, 'status', '--short'), '')
    assert.equal(text('README.md'), words)
    assert.equal(git(folder, 'show', 'HEAD:docs/new idea.md'), 'A boat.')
    assert.equal(git(folder, 'ls-files', 'dist', 'docs/long.txt'), '')
    await quiet()
  },
  'only what the person saw goes in, and what they had prepared for a commit is not lost': async () => {
    write('one.txt', 'one\n')
    write('prepared.txt', 'prepared\n')
    git(folder, 'add', 'prepared.txt')
    await outside((o) => o.many === 2, 'both are seen')
    // Another one comes after the look.
    await away()
    write('later.txt', 'later\n')
    await post('/gather', { words: 'Only one', files: ['one.txt', '../../etc/hosts', 'later.txt', '.git/config'] })
    await quiet()
    assert.equal(git(folder, 'show', '--name-only', '--format=', 'HEAD'), 'one.txt')
    assert.deepEqual(git(folder, 'status', '--short').split('\n').map((l) => l.trim()).sort(), ['?? later.txt', 'A  prepared.txt'])
    for (const one of ['later.txt', 'prepared.txt']) git(folder, 'add', one)
    commit('The rest', '.')
  },
  'one can go back behind it, and forward again': async () => {
    await page.goto(`${studio.at}/history`)
    const back = async (words) => {
      await page.getByRole('listitem').filter({ hasText: words }).first().getByRole('button', { name: 'Go back to this' }).click()
      await page.getByText('Building and checking the game as it was').waitFor()
      const p = await quiet()
      assert.deepEqual([p.trouble, p.outside.why], ['', ''])
    }
    await page.getByText('The rest', { exact: true }).waitFor({ timeout: 30_000 })
    await quiet()
    await back('No link')
    assert(!existsSync(at('docs/new idea.md')) && existsSync(at('docs/long.txt')))
    await back('A boat, and my words')
    assert.equal(text('docs/new idea.md'), 'A boat.\n')
    assert.equal(git(folder, 'status', '--short'), '')
  },
  'who writes down the idea does not write over what somebody wrote outside': async () => {
    await page.goto(`${studio.at}/idea`)
    await page.getByLabel('What the game is').fill('Words from the page.')
    // Nobody has seen this commit when the words arrive.
    await away()
    write('docs/idea.md', 'Words from outside.\n')
    commit('The idea, written outside', 'docs/idea.md')
    await post('/idea', { idea: 'Words from the page.', look: '', was_idea: '', was_look: '' })
    await quiet()
    assert.equal(text('docs/idea.md'), 'Words from outside.\n')
    await page.goto(`${studio.at}/idea`)
    await page.getByRole('alert').getByText('Nothing was written over, and your words are still here').waitFor()
    await page.getByText('Somebody changed this while you wrote.').waitFor()
    await page.getByText('Words from outside.', { exact: true }).waitFor()
    assert.equal(await page.getByLabel('What the game is').inputValue(), 'Words from the page.')
    await soundFor(page, 'Two ideas')
    await shoot(page, 'source-idea')
    await page.getByRole('button', { name: 'Save' }).click()
    await until(() => text('docs/idea.md') === 'Words from the page.\n', 'the second time it counts', 30_000)
    await quiet()
    assert.equal(await page.getByRole('alert').count(), 0)
  },
  'going back does not take away what nobody has seen yet': async () => {
    await away()
    write('outside.txt', 'from outside\n')
    const head = commit('Not seen yet', 'outside.txt')
    await post('/to', { commit: first })
    await quiet()
    assert.equal(git(folder, 'rev-parse', 'HEAD'), head)
    await page.goto(`${studio.at}/history`)
    await page.getByRole('alert').getByText('so it did not go back').waitFor()
    await page.getByRole('listitem').filter({ hasText: 'Not seen yet' }).getByText('Now', { exact: true }).waitFor()
    await shoot(page, 'source-not-back')
    await page.getByRole('button', { name: 'I have read it' }).click()
    await until(async () => (await page.getByRole('alert').count()) === 0, 'the words are gone')
  },
  'a file that Git ignores is not written over when an old state has one of the same name': async () => {
    write('notes/a.txt', 'old\n')
    const old = commit('With notes', 'notes')
    git(folder, 'rm', '-rq', 'notes')
    appendFileSync(at('.gitignore'), '\nnotes/\n')
    commit('Notes are only mine', '.gitignore')
    write('notes/a.txt', 'my own notes\n')
    await outside((_, p) => p.past[0].words === 'Notes are only mine', 'it came in')
    await quiet()
    await post('/to', { commit: old })
    const p = await quiet()
    assert.equal(text('notes/a.txt'), 'my own notes\n')
    assert.match(p.outside.why, /There is work in notes\/a\.txt/)
    rmSync(at('notes'), { recursive: true })
  },
  'a commit made while a version goes in counts, and the version goes in on top of it': async () => {
    const id = await keep('3')
    appendFileSync(at('README.md'), 'Not kept yet.\n')
    await ask(studio, 'POST', `/versions/${id}/put`)
    await until(async () => (await studio.whole()).work.some((w) => w.kind === 'put' && w.state === 'running'), 'it goes in')
    await sleep(1500)
    write('meanwhile.txt', 'meanwhile\n')
    const mine = commit('Meanwhile', 'meanwhile.txt')
    await quiet()
    const v = await version(id)
    assert.deepEqual([v.state, v.trouble], ['in', ''])
    assert.equal(git(folder, 'rev-parse', 'HEAD^'), mine)
    assert.equal(text('meanwhile.txt'), 'meanwhile\n')
    assert.match(text('README.md'), /Not kept yet/)
    assert.match(text('game/game.blood'), /WALK: f32 = 3\.0/)
    assert.equal(git(folder, 'status', '--short').trim(), 'M README.md')
  },
  'a file that waits to be kept is not written over, and the page says where to keep it': async () => {
    const id = await keep('2.7')
    appendFileSync(at('game/game.blood'), '// Half a thought\n')
    await page.goto(`${studio.at}/part/stairs/${id}`)
    await page.getByRole('button', { name: 'Put it in the game' }).click()
    await page.getByRole('alert').getByText('Keep it first, on the page Source').waitFor({ timeout: 120_000 })
    assert.match(text('game/game.blood'), /Half a thought/)
    await page.getByRole('link', { name: /^Source/ }).click()
    await page.getByRole('link', { name: /game\/game\.blood changed/ }).waitFor({ timeout: 30_000 })
    await page.getByLabel('What you changed').fill('Half a thought')
    await page.getByRole('button', { name: 'Keep these changes' }).click()
    await until(() => git(folder, 'status', '--short') === '', 'it is kept', 60_000)
    await quiet()
    await ask(studio, 'POST', `/versions/${id}/put`)
    await quiet()
    assert.equal((await version(id)).state, 'in')
    assert.match(text('game/game.blood'), /Half a thought/)
    assert.match(text('game/game.blood'), /WALK: f32 = 2\.7/)
  },
  'when somebody takes a commit back outside, its version is not in the game any more': async () => {
    const id = (await studio.whole()).versions[0].id
    git(folder, 'reset', '-q', '--hard', 'HEAD~1')
    await outside((o) => o.gone.length === 1, 'it is seen')
    assert.equal((await version(id)).state, 'was in')
    await page.goto(`${studio.at}/source`)
    await page.getByText('These commits are not in it any more').waitFor()
    await page.getByText('Stairs: pace 2.7').waitFor()
    // A commit that was only written anew is no loss.
    await quiet()
    git(folder, 'commit', '-q', '--amend', '-m', 'A whole thought')
    await outside((o, p) => p.past[0].words === 'A whole thought' && o.gone.length === 0, 'the new words are there')
    await quiet()
  },
  'nothing goes in while Git is in the middle of something, and it says so': async () => {
    const id = await keep('2.9')
    const branch = git(folder, 'symbolic-ref', '--short', 'HEAD')
    git(folder, 'checkout', '-q', '-b', 'other', 'HEAD~1')
    write('both.txt', 'theirs\n')
    commit('Theirs', 'both.txt')
    git(folder, 'checkout', '-q', branch)
    write('both.txt', 'ours\n')
    const head = commit('Ours', 'both.txt')
    assert.throws(() => git(folder, 'merge', '-q', 'other'))
    await page.goto(`${studio.at}/source`)
    await page.getByText('Git brings two branches together in the folder of the game just now.').waitFor({ timeout: 30_000 })
    await shoot(page, 'source-middle')
    await ask(studio, 'POST', `/versions/${id}/put`)
    await quiet()
    assert.match((await version(id)).trouble, /Git brings two branches together/)
    assert.equal(git(folder, 'rev-parse', 'HEAD'), head)
    git(folder, 'merge', '--abort')
    // Git has this file while somebody writes the words of a commit in their editor.
    write('.git/index.lock', '')
    await ask(studio, 'POST', `/versions/${id}/put`)
    await quiet()
    assert.match((await version(id)).trouble, /somebody may be writing a commit there/)
    assert(existsSync(at('.git/index.lock')), 'the lock of somebody else is gone')
    rmSync(at('.git/index.lock'))
    await ask(studio, 'POST', `/versions/${id}/put`)
    await quiet()
    assert.equal((await version(id)).state, 'in')
  },
  'when it cannot be kept, the reason is there and the button works again': async () => {
    write('fresh.txt', 'fresh\n')
    await page.goto(`${studio.at}/source`)
    await page.getByRole('link', { name: /fresh\.txt new/ }).waitFor({ timeout: 30_000 })
    chmodSync(at('fresh.txt'), 0)
    await page.getByLabel('What you changed').fill('Fresh')
    await page.getByRole('button', { name: 'Keep these changes' }).click()
    await page.getByRole('alert').getByText('Git could not keep this: open("fresh.txt"): Permission denied').waitFor({ timeout: 30_000 })
    await until(async () => page.getByRole('button', { name: 'Keep these changes' }).isEnabled(), 'the button works again')
    assert.equal(await page.getByLabel('What you changed').inputValue(), 'Fresh', 'the words are lost')
    await shoot(page, 'source-refused')
    chmodSync(at('fresh.txt'), 0o644)
    await page.getByRole('button', { name: 'Keep these changes' }).click()
    await until(() => git(folder, 'log', '-1', '--format=%s') === 'Fresh', 'it is kept now', 30_000)
    await page.getByText('Nothing. The history has all that is in the folder.').waitFor()
    write('fresh-2.txt', 'fresh\n')
    await page.getByRole('link', { name: /fresh-2\.txt new/ }).waitFor({ timeout: 30_000 })
    assert.equal(await page.getByLabel('What you changed').inputValue(), '', 'the words of before are still there')
    rmSync(at('fresh-2.txt'))
    await quiet()
  },
  'it looks right in light and on a phone': async () => {
    appendFileSync(at('README.md'), 'One more line.\n')
    write('docs/a-folder-with-a-rather-long-name/and-a-file-with-a-name-that-is-even-longer-than-that.md', 'Words.\n')
    for (const [name, more] of [['light', { dark: false }], ['phone', { width: 390, height: 844, dark: false }], ['phone-dark', { width: 390, height: 844 }]]) {
      const other = await visit(more)
      await other.goto(`${studio.at}/source`)
      await other.getByRole('link', { name: /README\.md changed/ }).waitFor({ timeout: 30_000 })
      await other.getByRole('heading', { name: 'All files' }).waitFor()
      await soundFor(other, `Source, ${name}`)
      await other.screenshot({ path: join(import.meta.dirname, `../../dist/try/source-${name}.png`), fullPage: true })
      await other.getByRole('link', { name: /README\.md changed/ }).click()
      await other.getByText('+One more line.').waitFor()
      await soundFor(other, `A change, ${name}`)
      await shoot(other, `source-change-${name}`)
      await other.context().close()
    }
    await page.goto('about:blank')
    await studio.stop()
  },
  'whoever may only look sees the kept files, and neither the folder nor a way to change it': async () => {
    ;({ studio, page, folder } = await bring({ mode: 'serve', env: { TRUST_PEOPLE: '1' } }))
    await page.goto(studio.home)
    const come = async (role) => {
      const { link } = await ask(studio, 'POST', '/workspaces/home/invites', { email: `${role}@yard.test`, role })
      const other = await visit()
      await other.goto(link)
      await other.getByLabel('Your name').fill(role)
      await other.getByLabel('Choose a password').fill('a house on a hill')
      await other.getByRole('button', { name: 'Make an account' }).click()
      await other.getByRole('button', { name: `Join as ${role}` }).click()
      await other.getByText('Three Embers').first().waitFor()
      const cookie = (await other.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ')
      const { csrf } = await (await fetch(`${studio.home}/api/me`, { headers: { cookie } })).json()
      return { page: other, at: { home: studio.home, headers: { cookie, 'x-csrf-token': csrf } } }
    }
    const eve = await come('viewer')
    const bob = await come('editor')
    write('private.txt', 'only for me\n')
    await page.goto(`${studio.at}/source`)
    await page.getByRole('link', { name: /private\.txt new/ }).waitFor({ timeout: 30_000 })
    const project = `/projects/${studio.id}`
    const refused = (who, method, path, body) => assert.rejects(ask(who.at, method, path, body), /: 403 /, path)
    for (const who of [eve, bob]) {
      const p = await ask(who.at, 'GET', project)
      assert.deepEqual([p.outside.loose, p.outside.many, p.may_keep], [[], 1, false])
      assert(!JSON.stringify(p).includes('private.txt') && !JSON.stringify(p).includes(folder), 'it says too much')
      await refused(who, 'POST', `${project}/gather`, { words: 'x', files: ['private.txt'] })
      await refused(who, 'GET', `${project}/files?path=private.txt&loose=yes`)
      assert((await ask(who.at, 'GET', `${project}/files?path=`)).files.some((f) => f.file === 'game/game.blood'))
    }
    await refused(eve, 'POST', `${project}/look`, {})
    await eve.page.goto(`${studio.at}/source/files/game`)
    await eve.page.getByRole('link', { name: /game\.blood/ }).first().waitFor()
    await eve.page.goto(`${studio.at}/source`)
    await eve.page.getByText('One file. Only whoever runs the studio sees it.').waitFor()
    assert.equal(await eve.page.getByRole('button', { name: 'Keep these changes' }).count(), 0)
    await soundFor(eve.page, 'Source for somebody who only looks')
    await shoot(eve.page, 'source-viewer')
    forgive('403')
    for (const who of [eve, bob]) await who.page.context().close()
    await page.goto('about:blank')
    await studio.stop()
  },
  'in a larger repository only the folder of the game counts': async () => {
    const top = many()
    folder = join(top, 'three-embers')
    const { home, stop } = await start({ data: place('data'), env: { ENGINES: engines, WORK: work } })
    const { id } = await ask(home, 'POST', '/workspaces/home/projects', { from: folder })
    studio = { home, id, at: `${home}/p/${id}`, whole: () => ask(home, 'GET', `/projects/${id}`) }
    await until(async () => { const p = await studio.whole(); assert.equal(p.trouble, ''); return p.page && p.work.length === 0 }, 'the game is there', 300_000)
    page = await visit()
    await page.goto(`${studio.at}/source`)
    await page.getByRole('link', { name: /README\.md/ }).waitFor()
    assert.equal(await page.getByText('other-game').count(), 0)
    writeFileSync(join(top, 'other-game/README.md'), 'Work on the other game.\n')
    write('README.md', 'Work on this one.\n')
    await page.getByRole('link', { name: /README\.md changed/ }).waitFor({ timeout: 30_000 })
    assert.equal(await page.locator('.loose li').count(), 1)
    await page.getByLabel('What you changed').fill('This one')
    await page.getByRole('button', { name: 'Keep these changes' }).click()
    await until(() => git(top, 'log', '-1', '--format=%s') === 'This one', 'it is kept', 30_000)
    await quiet()
    assert.equal(git(top, 'show', '--name-only', '--format=', 'HEAD'), 'three-embers/README.md')
    assert.equal(git(top, 'status', '--porcelain').trim(), 'M other-game/README.md')
    // A commit beside the game is no change of it, and the next version still goes in on top.
    git(top, 'commit', '-qam', 'Only the other game')
    write('README.md', 'Once more.\n')
    git(top, 'commit', '-qam', 'This game again')
    await page.getByText('“This game again” came in from outside.').waitFor({ timeout: 30_000 })
    const p = await quiet()
    assert.deepEqual(p.outside.came.map((c) => c.words), ['This game again'])
    await page.goto('about:blank')
    await stop()
  },
})
