import { createEffect, For, Show } from 'solid-js'
import { ago, type Whole } from '../api'
import { type Project, partAt, pictureAt } from '../project'
import { Act, Trouble, tell, useWork } from '../ui'
import { Sending } from './github'
import { Doing, Frame, Wrong } from './project'
import { Refused } from './source'

/** All states of the game, the newest first. Going back makes a new one, so nothing is ever lost. */
export function History(props: { of: Project }) {
  const going = useWork()
  const p = () => props.of.now() as Whole
  const under = () => p().work.some((w) => w.kind === 'back')
  // A project from before there was a history gets one when the files are looked at again.
  createEffect(
    () => !!p().program && p().past.length === 0 && p().work.length === 0 && !p().trouble,
    (wanted) => {
      if (wanted && props.of.may()) going.run(() => props.of.tell(`/projects/${props.of.id}/again`), 'again')
    },
  )
  return (
    <Frame of={props.of} title="History" about="Each change that went into the game, the newest first">
      <div class="stack wide">
        <Trouble of={going} />
        <Wrong of={props.of} />
        <Refused of={props.of} />
        <Sending of={props.of} />
        <Show when={under()}>
          <Doing of={props.of} />
        </Show>
        <ol class="lines past">
          <For each={p().past} keyed={(one) => one.commit}>
            {(one, i) => {
              const came = () => p().outside.came.some((c) => c.commit === one().commit)
              const v = () => p().versions.find((x) => x.id === one().version)
              return (
                <li class="row">
                  <Show when={v()?.picture} fallback={<span class="portrait" />}>
                    {(name) => <img class="portrait" src={pictureAt(name())} alt="" loading="lazy" />}
                  </Show>
                  <span class="cut">
                    <Show when={v()} fallback={one().words}>
                      {(made) => <a href={partAt(props.of.id, made().part, made().id)}>{one().words}</a>}
                    </Show>
                  </span>
                  <Show when={came()}>
                    <span class="quiet small">made outside</span>
                  </Show>
                  <span class="quiet small push">{ago(one().at * 1000)}</span>
                  <Show when={i() > 0} fallback={<strong class="now">Now</strong>}>
                    <Show when={props.of.may()}>
                      <Act
                        of={going}
                        what={one().commit}
                        text="Go back to this"
                        now="Beginning"
                        disabled={under()}
                        sure={`Make the game what it was with “${one().words}”? The game's own checks run first. What came after stays in this list, so you can go forward again.`}
                        do={async () => {
                          await props.of.tell(`/projects/${props.of.id}/to`, { commit: one().commit })
                          tell('The game is built and checked as it was then. That takes a moment.')
                        }}
                      />
                    </Show>
                  </Show>
                </li>
              )
            }}
          </For>
        </ol>
        <Show when={p().past.length >= 100}>
          <p class="quiet">Older ones are in Git.</p>
        </Show>
      </div>
    </Frame>
  )
}
