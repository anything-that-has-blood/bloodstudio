import { createEffect, createMemo, createSignal, onCleanup, Show } from 'solid-js'
import { type Doing, get, post } from '../api'
import { type Project, span } from '../project'
import { Act, Trouble, useWork } from '../ui'

/** What somebody can stop. The rest takes a moment, or is a helper, which has a button of its own. */
const STOPS = ['look', 'play', 'warm', 'fast', 'bring', 'put', 'back', 'engine', 'fetch']
/** So many milliseconds until it asks again what a build says. */
const AGAIN = 2000
/** So many milliseconds a job has to end after somebody stopped it. */
const ENDS = 30_000

/** The last words of a build, for whoever wants to see them. */
export function Details(props: { job: string; going?: boolean }) {
  const [open, setOpen] = createSignal(false)
  return (
    <>
      <button
        type="button"
        class="btn plain"
        aria-expanded={open() ? 'true' : 'false'}
        onClick={() => setOpen(!open())}
      >
        {open() ? 'Hide details' : 'Show details'}
      </button>
      <Show when={open() && props.job} keyed>
        {(job) => <Words job={job} going={!!props.going} />}
      </Show>
    </>
  )
}

function Words(props: { job: string; going: boolean }) {
  const [said, setSaid] = createSignal<string>()
  let box: HTMLElement | undefined
  const load = async () => {
    try {
      const got = await get<{ said: string }>(`/jobs/${props.job}/said`)
      setSaid(got.said)
    } catch {
      // It asks again in a moment, and what is there stays.
    }
  }
  load()
  const timer = setInterval(() => props.going && load(), AGAIN)
  onCleanup(() => clearInterval(timer))
  createEffect(said, () => box?.scrollTo({ top: box.scrollHeight }))
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: whoever has no mouse scrolls it with the arrow keys
    <section class="code said" tabindex={0} aria-label="Details" ref={(el) => (box = el)}>
      <pre>{said() === undefined ? 'Loading' : said() || 'This step has said nothing so far.'}</pre>
    </section>
  )
}

/** The step of a job, where it is done and for how long, with a way to look closer and to stop it. */
export function Now(props: { of: Project; work: Doing }) {
  const stopping = useWork()
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => setNow(Date.now()), 1000)
  onCleanup(() => clearInterval(timer))
  const since = (at: number) => span(now() + props.of.ahead() - at)
  const text = createMemo(() => {
    const w = props.work
    if (w.state === 'waiting') return `Waits for its turn, for ${since(w.at)}`
    const where = w.computer ? ` on ${w.computer}` : ''
    const most = w.step_until ? `, at most ${Math.round((w.step_until - w.step_at) / 60_000)} minutes` : ''
    return `${w.step || 'Beginning'}${where}, for ${since(w.step_at || w.began)}${most}`
  })
  const stop = async () => {
    const { id } = props.work
    await post(`/jobs/${id}/stop`)
    const until = Date.now() + ENDS
    while (Date.now() < until) {
      await props.of.again()
      if (!props.of.now()?.work.some((w) => w.id === id)) return
      await new Promise((done) => setTimeout(done, 500))
    }
    throw new Error('It has not stopped yet. It ends as soon as nothing is half done.')
  }
  return (
    <div class="now">
      <span class="quiet small">{text()}</span>
      <Show when={props.work.state === 'running'}>
        <Details job={props.work.id} going />
      </Show>
      <Show when={props.of.may() && STOPS.includes(props.work.kind)}>
        <Act of={stopping} class="btn plain" text="Stop" now="Stopping" do={stop} />
      </Show>
      <Trouble of={stopping} />
    </div>
  )
}

/** The words of the build behind a trouble, when there are any. */
export function Behind(props: { of: Project; trouble: string | undefined }) {
  const job = createMemo(() => props.of.now()?.failed.find((f) => props.trouble?.includes(f.trouble))?.id ?? '')
  return (
    <Show when={job()}>
      <div class="now">
        <Details job={job()} />
      </div>
    </Show>
  )
}
