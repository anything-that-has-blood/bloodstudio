import type { Element as Piece } from 'solid-js'
import { createSignal, For, onSettled, Show } from 'solid-js'
import { get, type Me, post, Refused, type Role, why } from '../api'
import { NAME } from '../brand'
import { pick, roleOf } from '../me'
import { leaveTo } from '../route'
import { comeBack, isKind, type Kind, leave, SERVICES } from '../social'
import { Act, Trouble, useWork } from '../ui'

const Card = (props: { title: string; children: Piece }) => {
  document.title = NAME
  return (
    <main class="sign">
      <div class="card">
        <h1>
          <img src="/icon.svg" width="22" height="22" alt="" />
          {NAME}
        </h1>
        <h2>{props.title}</h2>
        {props.children}
      </div>
    </main>
  )
}

const Asking = (props: { what: string }) => (
  <p class="row quiet" role="status">
    <i class="spin" /> {props.what}
  </p>
)

const quick = (me: Me) => me.github || me.google

/** The ways in through other services. */
function Doors(props: { me: Me; next: string; first?: string }) {
  const leaving = useWork()
  const all = () => (['github', 'google'] as Kind[]).filter((kind) => props.me[kind])
  return (
    <>
      <For each={all()}>
        {(kind) => (
          <Act
            of={leaving}
            what={kind}
            // Two ways are equal, and neither is the main one.
            class={all().length > 1 ? 'btn' : 'btn main'}
            text={`Continue with ${SERVICES[kind]}`}
            now={`Going to ${SERVICES[kind]}`}
            do={() => leave(kind, props.next, props.first)}
          />
        )}
      </For>
      <Trouble of={leaving} />
    </>
  )
}

/** An address, a name and a password, as far as they are needed. */
function Fields(props: {
  text: string
  now: string
  email?: string
  /** The address is given and cannot be another one. */
  fixed?: boolean
  name?: boolean
  fresh: boolean
  send: (body: { email: string; name: string; password: string }) => Promise<unknown>
}) {
  const work = useWork()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget as HTMLFormElement)
        const said = (name: string) => String(form.get(name) ?? '')
        work.run(() => props.send({ email: said('email'), name: said('name'), password: said('password') }))
      }}
    >
      <label>
        Email
        <input
          class="input"
          type="email"
          name="email"
          autocomplete="username"
          required
          readonly={props.fixed}
          value={props.email ?? ''}
        />
      </label>
      <Show when={props.name}>
        <label>
          Your name
          <input class="input" name="name" autocomplete="name" required maxlength={80} />
        </label>
      </Show>
      <label>
        {props.fresh ? 'Choose a password' : 'Password'}
        <input
          class="input"
          type="password"
          name="password"
          required
          autocomplete={props.fresh ? 'new-password' : 'current-password'}
          minlength={props.fresh ? 10 : undefined}
          aria-describedby={props.fresh ? 'how' : undefined}
        />
      </label>
      <Show when={props.fresh}>
        <p id="how" class="quiet">
          At least 10 characters. It lets you in from everywhere, so do not use it elsewhere.
        </p>
      </Show>
      <Act of={work} class="btn main" text={props.text} now={props.now} />
      <Trouble of={work} />
    </form>
  )
}

/** For whoever is not logged in. */
export function Sign(props: { me: Me }) {
  const here = () => location.pathname
  const [making, setMaking] = createSignal(false)
  return (
    <Card title={props.me.fresh ? 'Nobody has an account yet' : making() ? 'Make an account' : 'Log in'}>
      <Show
        when={!props.me.fresh}
        fallback={
          <>
            <p>
              The log of the server has a link that makes the first account, for whoever runs this studio. All projects
              that are here already belong to it.
            </p>
            <p class="quiet">
              In Docker, <span class="mono">docker logs NAME</span> shows it. The link works for a day, and a new one
              comes with each start.
            </p>
          </>
        }
      >
        <Show
          when={!quick(props.me)}
          fallback={
            <>
              <Doors me={props.me} next={here()} />
              <p class="quiet">
                {props.me.open ? 'You get an account with your first login.' : 'You need an invitation to get in.'}
              </p>
            </>
          }
        >
          <Show
            when={making()}
            fallback={
              <Fields
                text="Log in"
                now="One moment"
                fresh={false}
                send={async (body) => {
                  await post('/login', body)
                  await leaveTo(here())
                }}
              />
            }
          >
            <Fields
              text="Make an account"
              now="Making it"
              name
              fresh
              send={async (body) => {
                await post('/signup', body)
                await leaveTo('/')
              }}
            />
          </Show>
          <Show
            when={props.me.open}
            fallback={
              <p class="quiet small">
                You have no account? Ask somebody here to invite you. You forgot the password? Whoever runs this studio
                can give you a new link.
              </p>
            }
          >
            <button type="button" class="btn plain" onClick={() => setMaking(!making())}>
              {making() ? 'I have an account' : 'Make an account'}
            </button>
          </Show>
        </Show>
      </Show>
    </Card>
  )
}

/** Where a link of the program itself leads: to the first account, or back into one. */
export function Welcome(props: { me: Me; secret: string }) {
  const [whose, setWhose] = createSignal<{ first: boolean; email: string; name: string }>()
  const [lost, setLost] = createSignal('')
  const entering = useWork()
  onSettled(() => {
    get<{ first: boolean; email: string; name: string }>(`/welcome/${props.secret}`).then(
      (one) => setWhose(one),
      (error) => setLost(why(error)),
    )
  })
  const send = async (body: object) => {
    await post(`/welcome/${props.secret}`, body)
    await leaveTo('/')
  }
  return (
    <Card
      title={
        lost()
          ? 'This link does not open'
          : whose()?.first
            ? 'Make the first account'
            : whose()
              ? 'Welcome back'
              : 'One moment'
      }
    >
      <Show when={!lost() && !whose()}>
        <Asking what="Looking at the link" />
      </Show>
      <Show when={lost()}>
        <p class="wrong" role="alert">
          {lost()}
        </p>
        <a class="btn" href="/">
          Go to the first page
        </a>
      </Show>
      <Show when={whose()}>
        {(one) => (
          <>
            <Show when={one().first}>
              <p>It is yours when you run this studio. All projects that are here already belong to it.</p>
            </Show>
            <Show
              when={quick(props.me)}
              fallback={
                <Fields
                  text={one().first ? 'Make it and go in' : 'Keep it and go in'}
                  now="One moment"
                  email={one().email}
                  fixed={!one().first}
                  name={one().first}
                  fresh
                  send={send}
                />
              }
            >
              <Show
                when={one().first}
                fallback={
                  <>
                    <Act
                      of={entering}
                      class="btn main"
                      text={`Go in as ${one().name}`}
                      now="One moment"
                      do={() => send({})}
                    />
                    <Trouble of={entering} />
                  </>
                }
              >
                <Doors me={props.me} next="/" first={props.secret} />
              </Show>
            </Show>
          </>
        )}
      </Show>
    </Card>
  )
}

/** Where GitHub and Google send people back to. */
export function ComeBack(props: { kind: string }) {
  const [trouble, setTrouble] = createSignal('')
  onSettled(() => {
    if (!isKind(props.kind)) {
      setTrouble('There is nothing here.')
      return
    }
    comeBack(props.kind).then(
      (next) => location.replace(next),
      (error) => setTrouble(why(error)),
    )
  })
  return (
    <Card title={trouble() ? 'You are not logged in' : 'One moment'}>
      <Show when={trouble()} fallback={<Asking what="Asking who you are" />}>
        <p class="wrong" role="alert">
          {trouble()}
        </p>
        <a class="btn main" href="/" target="_self">
          Back to the login
        </a>
      </Show>
    </Card>
  )
}

/** Where the link of an invitation leads. */
export function Join(props: { me: Me; secret: string }) {
  const [offer, setOffer] = createSignal<{ name: string; email: string; role: Role }>()
  const [ended, setEnded] = createSignal(false)
  const [lost, setLost] = createSignal('')
  const joining = useWork()
  onSettled(() => {
    get<{ name: string; email: string; role: Role }>(`/offers/${props.secret}`).then(
      (one) => setOffer(one),
      // Without a connection nobody knows whether it has ended.
      (error) => (error instanceof Refused && [404, 422].includes(error.status) ? setEnded(true) : setLost(why(error))),
    )
  })
  const [known, setKnown] = createSignal(false)
  const again = () => leaveTo(`/join/${props.secret}`)
  return (
    <Card
      title={
        offer()
          ? `Join ${offer()?.name}`
          : ended()
            ? 'This invitation has ended'
            : lost()
              ? 'This invitation does not open'
              : 'One moment'
      }
    >
      <Show when={!offer() && !ended() && !lost()}>
        <Asking what="Looking at the invitation" />
      </Show>
      <Show when={lost()}>
        <p class="wrong" role="alert">
          {lost()}
        </p>
        <button type="button" class="btn" onClick={() => location.reload()}>
          Try again
        </button>
      </Show>
      <Show when={ended()}>
        <p>It was used already, or it is older than 14 days. Ask for a new one.</p>
        <a class="btn" href="/">
          Go to the first page
        </a>
      </Show>
      <Show when={offer()}>
        {(o) => (
          <Show
            when={props.me.inside}
            fallback={
              <>
                <p>
                  You are invited as {roleOf(o().role)}, with the address <strong>{o().email}</strong>.
                </p>
                <Show
                  when={quick(props.me)}
                  fallback={
                    <>
                      <Fields
                        text={known() ? 'Log in' : 'Make an account'}
                        now="One moment"
                        email={o().email}
                        fixed
                        name={!known()}
                        fresh={!known()}
                        send={async (body) => {
                          await post(known() ? '/login' : '/signup', { ...body, invitation: props.secret })
                          await again()
                        }}
                      />
                      <button type="button" class="btn plain" onClick={() => setKnown(!known())}>
                        {known() ? 'I need an account' : 'I have an account'}
                      </button>
                    </>
                  }
                >
                  <Doors me={props.me} next={`/join/${props.secret}`} />
                </Show>
              </>
            }
          >
            <Show
              when={o().email === props.me.user?.email}
              fallback={
                <>
                  <p>
                    This invitation is for {o().email}, and you are logged in as {props.me.user?.email}. Log out, and
                    open the link again.
                  </p>
                  <Act
                    of={joining}
                    text="Log out"
                    now="Logging out"
                    do={async () => {
                      await post('/logout')
                      await again()
                    }}
                  />
                </>
              }
            >
              <Act
                of={joining}
                class="btn main"
                text={`Join as ${props.me.user?.name}`}
                now="Joining"
                do={async () => {
                  pick((await post<{ id: string }>(`/offers/${props.secret}`)).id)
                  await leaveTo('/')
                }}
              />
            </Show>
            <Trouble of={joining} />
          </Show>
        )}
      </Show>
    </Card>
  )
}
