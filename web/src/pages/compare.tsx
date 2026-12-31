import { createMemo, createSignal, For, Show } from 'solid-js'
import type { Part } from '../api'
import { lack } from '../graphics'
import { type Project, partAt } from '../project'
import { go, onward } from '../route'
import { Shell } from '../Shell'
import { Begins, type Game, type Knob, Stage, useGame } from '../Stage'
import { Act, Trouble, useWork, type Work } from '../ui'
import { Clock, type Shown, shownOf } from './part'
import { Bar, menuOf, PartList } from './project'

const MOMENTS = [0.5, 1, 2, 3, 5, 8]

/** Two versions side by side, at the same moment. */
export function Compare(props: { of: Project; part: Part; left: Shown; right: Shown }) {
  const [left, right] = [useGame(), useGame()]
  const deciding = useWork()
  const [moment, setMoment] = createSignal('')
  const all = createMemo(() => shownOf(props.of, props.part).filter((s) => s.page))
  const both = (words: string) => {
    left.say(words)
    right.say(words)
  }
  const ready = () => left.there() && right.there()
  const rows = createMemo(() => (ready() ? differences(left.told()?.knobs ?? [], right.told()?.knobs ?? []) : []))
  const place = (l: string, r: string) => partAt(props.of.id, props.part.id, `${r}/with/${l}`)
  /** One filled button is enough. With two new versions neither is the main one. */
  const isAlone = () => [props.left, props.right].filter(waits).length === 1
  return (
    <Shell
      title={props.part.name}
      about={`${props.left.name} and ${props.right.name.toLowerCase()}, the same moment`}
      menu={menuOf(props.of)}
      bar={<Bar of={props.of} />}
      list={<PartList of={props.of} kind={props.part.kind} />}
      actions={
        <a class="btn" href={partAt(props.of.id, props.part.id, props.right.id)}>
          Back
        </a>
      }
    >
      <div class="look">
        <Trouble of={deciding} />
        <div class="two">
          <Show when={props.left.id} keyed>
            {(_) => (
              <Side
                of={props.of}
                part={props.part}
                shown={props.left}
                all={all()}
                game={left}
                label="On the left"
                to={(id) => place(id, props.right.id)}
                work={deciding}
                main={isAlone()}
              />
            )}
          </Show>
          <Show when={props.right.id} keyed>
            {(_) => (
              <Side
                of={props.of}
                part={props.part}
                shown={props.right}
                all={all()}
                game={right}
                label="On the right"
                to={(id) => place(props.left.id, id)}
                work={deciding}
                main={isAlone()}
              />
            )}
          </Show>
        </div>
        <Clock games={[left, right]} moved={() => setMoment('')}>
          <span class="row">
            <span class="quiet small">Both after</span>
            <fieldset class="pick" aria-label="Both after so many seconds">
              <For each={MOMENTS}>
                {(s) => (
                  <button
                    type="button"
                    disabled={!ready()}
                    aria-pressed={moment() === String(s) ? 'true' : 'false'}
                    onClick={() => {
                      setMoment(String(s))
                      both(`to ${s}`)
                    }}
                  >
                    {s} s
                  </button>
                )}
              </For>
            </fieldset>
          </span>
        </Clock>
        <section class="stack">
          <h2>What is different</h2>
          <Show
            when={rows().length > 0}
            fallback={
              <p class="quiet">
                {!props.right.address
                  ? 'This game shows no part alone, so it has no settings to compare.'
                  : ready()
                    ? 'The settings of both are the same. The difference is in how it is made.'
                    : lack()
                      ? 'It needs the games, which this browser cannot show.'
                      : 'It comes with the games.'}
              </p>
            }
          >
            <table>
              <thead>
                <tr>
                  <th>Setting</th>
                  <th>{props.left.name}</th>
                  <th>{props.right.name}</th>
                </tr>
              </thead>
              <tbody>
                <For each={rows()}>
                  {(r) => (
                    <tr>
                      <td>{r.name}</td>
                      <td>{r.left}</td>
                      <td>{r.right}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </Show>
        </section>
      </div>
    </Shell>
  )
}

/** Whether one can put it in the game from here. */
const waits = (shown: Shown) => shown.version?.state === 'new' && shown.version.ready

/** One of the two: the game, which one it is, and the way into the game. */
function Side(props: {
  of: Project
  part: Part
  shown: Shown
  all: Shown[]
  game: Game
  label: string
  to: (id: string) => string
  work: Work
  main: boolean
}) {
  return (
    <section class="theatre" aria-label={props.label}>
      <div class="stage">
        <Show when={!lack()}>
          <Stage
            of={props.game}
            page={props.shown.page}
            address={props.shown.address}
            title={`${props.part.name}, ${props.shown.name.toLowerCase()}`}
          />
        </Show>
        <Show when={lack() || (props.shown.address && !props.game.there())}>
          <Begins of={props.game} />
        </Show>
      </div>
      <div class="row">
        <select class="input fit" aria-label={props.label} onChange={(e) => go(props.to(e.currentTarget.value))}>
          <For each={props.all} keyed={(s) => s.id}>
            {(s) => (
              <option value={s().id} selected={s().id === props.shown.id}>
                {s().name}
              </option>
            )}
          </For>
        </select>
        <span class="quiet cut">{props.shown.state}</span>
        <Show when={props.of.may() && waits(props.shown) && props.shown.version}>
          {(v) => (
            <Act
              of={props.work}
              what={v().id}
              class={props.main ? 'btn main push' : 'btn push'}
              text={`Put ${v().number} in the game`}
              now="Putting it in"
              do={async () => {
                const on = onward()
                const { id } = v()
                await props.of.tell(`/versions/${id}/put`)
                on(partAt(props.of.id, props.part.id, id))
              }}
            />
          )}
        </Show>
      </div>
    </section>
  )
}

const round = (k: Knob | undefined) =>
  k ? (k.kind === 'number' ? String(Math.round(Number(k.value) * 1000) / 1000) : k.value) : 'is not there'

const differences = (left: Knob[], right: Knob[]) =>
  [...new Set([...left, ...right].filter((k) => k.kind !== 'press').map((k) => k.name))]
    .map((name) => ({
      name,
      left: round(left.find((k) => k.name === name)),
      right: round(right.find((k) => k.name === name)),
    }))
    .filter((r) => r.left !== r.right)
