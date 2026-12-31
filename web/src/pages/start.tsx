import { For, Show } from 'solid-js'
import { type Games, type Me, post } from '../api'
import { draft } from '../draft'
import adventure from '../games/adventure.webp'
import defence from '../games/defence.webp'
import empty from '../games/empty.webp'
import platformer from '../games/platformer.webp'
import rooms from '../games/rooms.webp'
import shooter from '../games/shooter.webp'
import { load } from '../load'
import { workspace } from '../me'
import { onward } from '../route'
import { Shell } from '../Shell'
import { Act, Trouble, useWork } from '../ui'
import { Here, HOME } from './home'

/** The small games of the engine, as `RECIPES` in server/studio.blood has them. The pictures are of the games themselves: `tools/try/start.mjs --pictures` takes them. */
const FIRST = [
  {
    id: 'adventure',
    name: 'Adventure',
    about: 'Find three embers in a valley and bring them to the shrine in time.',
    picture: adventure,
  },
  {
    id: 'rooms',
    name: 'House with guards',
    about: 'Take three gems, find the key, and get out before a guard touches you.',
    picture: rooms,
  },
  {
    id: 'platformer',
    name: 'Jump and run',
    about: 'Jump over spikes, take all the coins and reach the flag.',
    picture: platformer,
  },
  {
    id: 'shooter',
    name: 'Shooter',
    about: 'Hold a yard against robots that come in three waves.',
    picture: shooter,
  },
  {
    id: 'defence',
    name: 'Tower defence',
    about: 'Build towers beside a path and keep the waves from the castle.',
    picture: defence,
  },
  {
    id: 'empty',
    name: 'Empty floor',
    about: 'Only a ball that rolls where you steer it. The rest is your idea.',
    picture: empty,
  },
]

/** The way to a game that nobody has made yet: what it begins with, its name, and the idea of it. */
export function Start(props: { me: Me }) {
  const starting = useWork()
  const [chosen, setChosen] = draft('start recipe')
  const [typed, setName] = draft('start name')
  const [written, setIdea] = draft('start idea')
  const recipe = () => chosen() ?? 'adventure'
  const name = () => typed() ?? ''
  const games = props.me.local ? load<Games>('/games', 2000, (now) => now?.looked === true) : { now: () => undefined }
  const start = async () => {
    const on = onward()
    const body = { recipe: recipe(), name: name(), idea: written() ?? '' }
    const { id } = await post<{ id: string }>(`/workspaces/${workspace()?.id}/new`, body)
    for (const forget of [setChosen, setName, setIdea]) forget(undefined)
    on(`/p/${id}`)
  }
  return (
    <Shell title="Start a new game" menu={HOME()} bar={<Here />}>
      <form
        class="begin"
        onSubmit={(e) => {
          e.preventDefault()
          starting.run(start)
        }}
      >
        <h2 id="with">What do you want to begin with?</h2>
        <fieldset class="firsts" aria-labelledby="with">
          <For each={FIRST}>
            {(one) => (
              <label>
                <img src={one.picture} width="480" height="270" alt="" />
                <span class="row">
                  <input
                    type="radio"
                    name="recipe"
                    value={one.id}
                    checked={recipe() === one.id}
                    onChange={() => setChosen(one.id)}
                  />
                  <strong>{one.name}</strong>
                </span>
                <span class="quiet small">{one.about}</span>
              </label>
            )}
          </For>
        </fieldset>
        <label class="stack">
          <h3>What is your game called?</h3>
          <input
            class="input"
            maxlength={60}
            autocomplete="off"
            placeholder="Night walk"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
        <div class="stack">
          <label class="stack">
            <h3>What shall it become?</h3>
            <textarea
              class="input"
              rows={4}
              placeholder="Who are you in it, what do you do, and what is the fun of it?"
              value={written() ?? ''}
              onInput={(e) => setIdea(e.currentTarget.value)}
              // With the Tab key the browser shows only the line with the cursor, and cuts the rest of the field.
              onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
            />
          </label>
          <p class="quiet small">
            You can leave this empty and write it later. Nothing changes by itself: each helper that you ask for a
            change reads it first.
          </p>
        </div>
        <div class="stack">
          <div class="row">
            <Act of={starting} class="btn main" text="Start it" now="Starting it" disabled={name().trim() === ''} />
            <Trouble of={starting} />
          </div>
          <Show when={games.now()?.start}>
            {(place) => (
              <p class="quiet small">
                It gets a folder of its own in <span class="mono">{place()}</span>, with a history from the first day.
              </p>
            )}
          </Show>
        </div>
      </form>
    </Shell>
  )
}
