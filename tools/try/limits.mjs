// Row 3.8: a helper that takes too much of the server ends, and the studio works on. Always with --image: on a computer of one's own a helper is a program like any other.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { shoot, sleep, soundFor, until, walk } from './kit.mjs'
import { bring, inImage } from './part.mjs'

assert(inImage, 'this walk needs --image')

let studio
let page
let watching = true
const waits = []
/** How long the studio takes to answer while the helper does its worst. */
const watch = async () => {
  while (watching) {
    const begin = Date.now()
    const ok = await fetch(`${studio.home}/health`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.ok, () => false)
    waits.push(ok ? Date.now() - begin : 1e9)
    await sleep(200)
  }
}
const programs = () => Number(studio.asRoot('sh', '-c', 'ps -eo user= | grep -c "^work" || true'))
const began = () => studio.asRoot('sh', '-c', 'ps -o lstart= -p 1; ps -eo user:20=,pid=,args= | grep "^app" | grep -v " ps \\| grep \\|sleep\\|<defunct>" | grep -c "server\\|runner\\|gate"')
const wish = async (words) => {
  await page.goto(`${studio.at}/part/jump/game`)
  await page.getByLabel('What should be different?').fill(words)
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
}
const newest = async () => (await studio.whole()).versions[0]
/** It ended with its reason, and what it did before that is still there. */
const endedWith = async (words) => {
  await page.getByRole('alert').getByText(words).waitFor({ timeout: 180_000 })
  await page.getByRole('button', { name: 'Put it in the game' }).waitFor()
  const v = await newest()
  assert.match(studio.inside('git', '-C', '/app/data/home/three-embers', 'show', `refs/studio/${v.id}:game/game.blood`), /JUMP: f32 = 1\.5/)
  await until(() => programs() === 0, 'nothing of it is left', 20_000)
}
let before

await walk({
  'one that eats memory ends, and says so': async () => {
    ;({ studio, page } = await bring({ script: join(import.meta.dirname, 'scripts/eats.mjs') }))
    before = began()
    watch()
    await wish('Eat all of the memory.')
    await endedWith(/needed more than 4 GB of memory/)
    await soundFor(page, 'A helper that needed too much')
    await shoot(page, 'limits-memory')
  },
  'one that starts programs without end gets no more, and can be stopped': async () => {
    await wish('Start programs without end.')
    await until(() => programs() > 300, 'it starts them', 180_000)
    await sleep(8000)
    assert(programs() <= 1100, `${programs()} programs`)
    await page.getByRole('button', { name: 'Stop and show me' }).click()
    await until(() => programs() === 0, 'nothing of it is left', 30_000)
  },
  'one that fills the disk ends, and the room is there again': async () => {
    // As if the disk had 3 GB for the copies.
    studio.asRoot('sh', '-c', `mkdir -p /app/data/bin && cat > /app/data/bin/df <<'DF'
#!/bin/sh
used=$(du -sk /app/data/work/projects /app/data/home 2>/dev/null | awk '{ all += $1 } END { print all }')
echo Filesystem 1024-blocks Used Available Capacity Mounted on
echo /dev/a 3000000 $used $((3000000 - used)) 1% /app/data
DF
chmod 755 /app/data/bin/df /app/data/bin`)
    const room = () => Number(studio.inside('df', '-Pk', '/').split('\n')[1].split(' ')[3])
    const free = room()
    await wish('Fill the disk.')
    await endedWith(/was ended, because the disk of the studio was nearly full/)
    await shoot(page, 'limits-disk')
    await until(() => room() > free - 150_000, () => `the room is there again: ${free} and then ${room()}`, 30_000)
  },
  'meanwhile the studio answered, and nothing of it ended': async () => {
    watching = false
    const slowest = Math.max(...waits)
    console.log(`${waits.length} times asked, the slowest answer took ${slowest} ms`)
    assert(slowest < 3000, `${slowest}`)
    assert.equal(began(), before)
  },
})
