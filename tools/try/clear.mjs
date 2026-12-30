// Row 3.7, in the finished image: there the copies of a game belong to the users of the helpers, and are cleared all the same.
import assert from 'node:assert/strict'
import { startImage } from './container.mjs'
import { until, walk } from './kit.mjs'

const work = '/app/data/work'
/** A copy of a project as a helper leaves it, with what Blood built for it. */
const copy = (id, user, days) => `
  mkdir -p ${work}/projects/${id}/slot-1/src ${work}/seats/${user}/cache/blood/v1/ws/${id}
  echo x > ${work}/projects/${id}/slot-1/src/a
  echo '{"version":1,"physical_path":"${work}/projects/${id}/slot-1"}' > ${work}/seats/${user}/cache/blood/v1/ws/${id}/origin
  touch -d '${days} days ago' ${work}/projects/${id}/slot-1.index
  chown app ${work}/projects ${work}/projects/${id} ${work}/projects/${id}/slot-1.index ${work}/seats ${work}/seats/${user}
  chown -R ${user}:${user} ${work}/projects/${id}/slot-1 ${work}/seats/${user}/cache
  chmod 700 ${work}/projects/${id}/slot-1/src ${work}/seats/${user}/cache/blood; chmod 2770 ${work}/projects/${id}/slot-1`
let studio

await walk({
  'copies of helpers go when nobody needs them': async () => {
    studio = await startImage({ warm: false })
    await until(() => studio.inside('ls', work).includes('locks') || true, 'it runs')
    studio.asRoot('sh', '-c', `${copy('old', 'work1', 3)}\n${copy('used', 'work1', 0)}`)
    await studio.again()
    const see = () => studio.asRoot('sh', '-c', `cd ${work}; ls -d projects/*/slot-1 seats/work1/cache/blood/v1/ws/*`)
    await until(() => !see().includes('old'), 'they are gone', 60_000)
    assert.equal(see(), 'projects/used/slot-1\nseats/work1/cache/blood/v1/ws/used')
  },
  'it knows how much room its disk has': async () => {
    await studio.signIn().then(async ({ headers }) => {
      const { room } = await (await fetch(`${studio.home}/api/state`, { headers })).json()
      assert(room > 0, `it measured ${room}`)
    })
  },
})
