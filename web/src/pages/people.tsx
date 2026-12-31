import { Trash2 } from 'bloodicons/nodes'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { type People, patch, post, type Role, remove } from '../api'
import { load } from '../load'
import { leads, lookAgain, me, ROLES, roleOf, workspace } from '../me'
import { go } from '../route'
import { Shell, Wait } from '../Shell'
import { Act, copyText, Trouble, tell, useWork } from '../ui'
import { Here, HOME } from './home'

/** Who works in this workspace. They all have the same projects. */
export function PeoplePage() {
  return (
    <Shell title="People" about="Everybody here has the same projects" menu={HOME()} bar={<Here />}>
      <Show when={workspace()?.id} keyed>
        {(id) => <Inside id={id} />}
      </Show>
    </Shell>
  )
}

function Inside(props: { id: string }) {
  const base = `/workspaces/${props.id}`
  const all = load<People>(base)
  const working = useWork()
  const inviting = useWork()
  const naming = useWork()
  const [name, setName] = createSignal<string>()
  const [link, setLink] = createSignal<{ link: string; email: string }>()
  const manages = () => leads(all.now()?.role)
  const mayGive = createMemo(() =>
    ROLES.filter((r) => r.id === 'viewer' || (me()?.safe && (r.id !== 'admin' || all.now()?.role === 'owner'))),
  )
  const change = async (user: string, role: string) => {
    await post(`${base}/members`, { user, role })
    await all.again()
    await lookAgain()
  }
  return (
    <Show when={all.now()} fallback={<Wait what="Loading" lost={all.lost()} again={all.again} />}>
      {(w) => (
        <div class="settings people">
          <Show when={manages()}>
            <section>
              <h2>Invite somebody</h2>
              <form
                class="row"
                onSubmit={(e) => {
                  e.preventDefault()
                  const box = e.currentTarget as HTMLFormElement
                  const form = new FormData(box)
                  const field = box.elements.namedItem('email') as HTMLInputElement
                  const email = String(form.get('email'))
                  inviting.run(async () => {
                    const got = await post<{ link: string }>(`${base}/invites`, { email, role: form.get('role') })
                    field.value = ''
                    setLink({ link: got.link, email })
                    await all.again()
                  })
                }}
              >
                <input
                  class="input"
                  type="email"
                  name="email"
                  required
                  aria-label="Email"
                  placeholder="name@example.com"
                />
                <select class="input fit" name="role" aria-label="What they may do">
                  <For each={mayGive()}>
                    {(r) => (
                      <option value={r.id} selected={r.id === (me()?.safe ? 'editor' : 'viewer')}>
                        {r.text}
                      </option>
                    )}
                  </For>
                </select>
                <Act of={inviting} class="btn main" text="Invite" now="Inviting" />
              </form>
              <Trouble of={inviting} />
              <Show when={!me()?.safe}>
                <p class="note">
                  On this server others can only look and play, because nothing would keep what they bring away from
                  your data. Start the container with <span class="mono">--cap-add NET_ADMIN</span>, then they can also
                  change games.
                </p>
              </Show>
              <Show when={link()}>
                {(one) => (
                  <div class="note stack">
                    <p>
                      Send this link to {one().email}. It works for this address only, once, for 14 days. The studio
                      sends no mail by itself.
                    </p>
                    <div class="row">
                      <code class="mono command">{one().link}</code>
                      <button type="button" class="btn" onClick={() => copyText(one().link)}>
                        Copy
                      </button>
                    </div>
                  </div>
                )}
              </Show>
            </section>
          </Show>
          <section>
            <h2>Who is here</h2>
            <ul class="lines">
              <For each={w().people} keyed={(p) => p.id}>
                {(p) => {
                  const isMe = () => p().id === me()?.user?.id
                  const mayChange = () =>
                    manages() && !isMe() && p().role !== 'owner' && (p().role !== 'admin' || w().role === 'owner')
                  return (
                    <li class="row">
                      <span class="stack">
                        <strong>
                          {p().name}
                          {isMe() ? ' (you)' : ''}
                        </strong>
                        <span class="quiet small">{p().email}</span>
                      </span>
                      <Show when={mayChange()} fallback={<span class="quiet push">{roleOf(p().role)}</span>}>
                        <Show when={working.busy() === `role ${p().id}`}>
                          <span class="row quiet small push" role="status">
                            <i class="spin" /> Changing
                          </span>
                        </Show>
                        <select
                          class="input fit push"
                          aria-label={`What ${p().name} may do`}
                          disabled={working.busy() !== ''}
                          onChange={(e) => {
                            const box = e.currentTarget
                            const was = p().role
                            working.run(async () => {
                              try {
                                await change(p().id, box.value)
                                tell(`${p().name} is ${roleOf(box.value as Role)} now.`)
                              } catch (error) {
                                box.value = was
                                throw error
                              }
                            }, `role ${p().id}`)
                          }}
                        >
                          <For each={mayGive()}>
                            {(r) => (
                              <option value={r.id} selected={r.id === p().role}>
                                {r.text}
                              </option>
                            )}
                          </For>
                        </select>
                        <Act
                          of={working}
                          what={p().id}
                          class="btn plain icon"
                          only
                          icon={Trash2}
                          text={`Take ${p().name} out`}
                          now="Taking out"
                          sure={`Take ${p().name} out of ${w().name}? What they made stays here.`}
                          do={() => change(p().id, '')}
                        />
                      </Show>
                      <Show when={isMe() && w().role !== 'owner'}>
                        <Act
                          of={working}
                          what="leave"
                          class="btn plain"
                          text="Leave"
                          now="Leaving"
                          sure={`Leave ${w().name}? You need a new invitation to come back.`}
                          do={async () => {
                            await post(`${base}/members`, { user: p().id, role: '' })
                            await lookAgain()
                            go('/')
                          }}
                        />
                      </Show>
                    </li>
                  )
                }}
              </For>
              <For each={w().invites} keyed={(i) => i.id}>
                {(i) => (
                  <li class="row">
                    <span class="stack">
                      <span>{i().email}</span>
                      <span class="quiet small">Invited as {roleOf(i().role)}, has not joined yet</span>
                    </span>
                    <Act
                      of={working}
                      what={i().id}
                      class="btn plain push"
                      text="Take it back"
                      now="Taking it back"
                      do={async () => {
                        await remove(`${base}/invites/${i().id}`)
                        setLink(undefined)
                        await all.again()
                      }}
                    />
                  </li>
                )}
              </For>
            </ul>
            <Trouble of={working} />
            <dl class="facts">
              <For each={ROLES}>
                {(r) => (
                  <>
                    <dt>{r.text}</dt>
                    <dd class="quiet">{r.may}</dd>
                  </>
                )}
              </For>
            </dl>
          </section>
          <Show when={manages()}>
            <section>
              <h2>Name of the workspace</h2>
              <form
                class="row"
                onSubmit={(e) => {
                  e.preventDefault()
                  naming.run(async () => {
                    await patch(base, { name: name() ?? w().name })
                    await all.again()
                    await lookAgain()
                    setName(undefined)
                  })
                }}
              >
                <input
                  class="input"
                  aria-label="Name of the workspace"
                  maxlength={80}
                  value={name() ?? w().name}
                  onInput={(e) => setName(e.currentTarget.value)}
                />
                <Act of={naming} text="Save" now="Saving" disabled={(name() ?? w().name) === w().name} />
              </form>
              <Show when={w().role === 'owner' && props.id !== 'home'}>
                <Act
                  of={naming}
                  what="gone"
                  class="btn plain"
                  icon={Trash2}
                  text="Remove this workspace"
                  now="Removing"
                  sure={`Remove ${w().name}? Whoever is in it is out then. It has to be empty of projects.`}
                  do={async () => {
                    await remove(base)
                    await lookAgain()
                    go('/')
                  }}
                />
              </Show>
              <Trouble of={naming} />
            </section>
          </Show>
        </div>
      )}
    </Show>
  )
}
