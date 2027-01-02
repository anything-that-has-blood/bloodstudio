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
import { Act, Trouble, tell, useWork } from '../ui'
import { InClaude, NoClaude, useClaude } from './claude'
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

/** Ideas for somebody who has none yet. Each fills the fields below it, where one can change all of it. */
const IDEAS = [
  {
    name: 'The last lighthouse',
    about: 'Carry light through a storm',
    recipe: 'adventure',
    idea: 'You are the keeper of a lighthouse on a small island. A storm comes, and the lamp is going out. Carry oil from the huts to the tower before it is dark. The wind pushes you, and the light of the tower shows the way. The fun is to choose: the short way over wet rocks, or the long and safe one.',
  },
  {
    name: 'Night at the museum',
    about: 'Sneak past the guards',
    recipe: 'rooms',
    idea: 'You are a thief with a good heart who brings stolen paintings back. Sneak through a museum at night and hang three paintings in their places. Guards walk their rounds with lamps, and some floors creak. The fun is to watch a guard, wait for the right moment, and run.',
  },
  {
    name: 'Cloud courier',
    about: 'Jump from cloud to cloud',
    recipe: 'platformer',
    idea: 'You bring letters to people who live on clouds. Clouds sink slowly while you stand on them, and the wind carries you when you jump into it. Take all the letters and reach the postbox. The fun is to keep moving, and to find the line without a stop.',
  },
  {
    name: 'Garden patrol',
    about: 'Hold the vegetable patch',
    recipe: 'shooter',
    idea: 'You are a garden gnome with a water hose. Slugs and beetles come in waves to eat the vegetables. Water pushes them away and makes the plants grow. The fun is that the same water defends and feeds, and there is never enough of it.',
  },
  {
    name: 'Castle of sand',
    about: 'Build before the tide comes',
    recipe: 'defence',
    idea: 'You build towers of sand on a beach. Crabs walk along the path to your castle, and after each wave the tide takes what stands too low. The fun is to build in a good place for now, and to know that it does not last.',
  },
  {
    name: 'Two on one floor',
    about: 'A duel at one keyboard',
    recipe: 'empty',
    idea: 'Two people play at one keyboard, each with a ball. Push the other one off a round floor that gets smaller. One round takes less than a minute, and the next one begins at once. The fun is to lure the other one to the edge.',
  },
  {
    name: 'A short film',
    about: '15 seconds that play by themselves',
    recipe: 'empty',
    idea: 'This is a film and no game: 15 seconds that play by themselves and begin again. Nobody steers anything. A small boat of paper sails through a flooded street at night, past lit windows, and a lamp goes on when it comes by. Three shots: from far above, close to the water, and from behind. Make the film one part with a case of its own. It plays in the page. It cannot be saved as a video file yet.',
  },
]

/** The way to a game that nobody has made yet: what it begins with, its name, and the idea of it. */
export function Start(props: { me: Me }) {
  const starting = useWork()
  const claude = useClaude()
  const [chosen, setChosen] = draft('start recipe')
  const [typed, setName] = draft('start name')
  const [written, setIdea] = draft('start idea')
  const recipe = () => chosen() ?? 'adventure'
  const name = () => typed() ?? ''
  const filled = () => IDEAS.find((one) => one.idea === written() && one.name === typed())
  let ready!: HTMLDivElement
  const fill = (one: { name: string; recipe: string; idea: string }) => {
    const [oldRecipe, oldName, oldIdea] = [chosen(), typed(), written()]
    const isOwn = !filled() && !!(oldName?.trim() || oldIdea?.trim())
    setChosen(one.recipe)
    setName(one.name)
    setIdea(one.idea)
    ready.scrollIntoView({ block: 'end' })
    if (isOwn)
      tell('The idea took the place of your words.', {
        text: 'Take mine back',
        now: 'Taking them back',
        do: async () => {
          setChosen(oldRecipe)
          setName(oldName)
          setIdea(oldIdea)
        },
      })
  }
  const words = () =>
    [
      `Start a new game with start_game: the recipe “${recipe()}”, the name “${name().trim()}”${props.me.local ? '' : `, the workspace ${workspace()?.id}`}.`,
      written()?.trim()
        ? `The idea: ${written()?.trim()}`
        : 'I have no idea written down yet. Ask me what it shall become.',
      'When it is ready, tell me which parts you would make, and begin with the most important one.',
    ].join('\n')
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
        <section class="stack">
          <h2 id="ideas">Take an idea, or write your own</h2>
          <ul class="ideas" aria-labelledby="ideas">
            <For each={IDEAS}>
              {(one) => (
                <li>
                  <button type="button" aria-pressed={filled() === one ? 'true' : 'false'} onClick={() => fill(one)}>
                    <strong>{one.name}</strong>
                    <span class="quiet small">{one.about}</span>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </section>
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
        <div class="stack" ref={ready}>
          <InClaude of={claude} main words={words()} disabled={name().trim() === ''} />
          <div class="row">
            <Act
              of={starting}
              class={claude.may() ? 'btn' : 'btn main'}
              text={claude.may() ? 'Start it here' : 'Start it'}
              now="Starting it"
              disabled={name().trim() === ''}
            />
            <Trouble of={starting} />
          </div>
          <NoClaude of={claude} />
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
