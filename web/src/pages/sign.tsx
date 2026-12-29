import { createSignal } from 'solid-js'
import { post } from '../api'
import { NAME } from '../brand'
import { Act, Trouble, useWork } from '../ui'

/** Logs the owner in. With the secret of a link it lets them choose the password. */
export function Sign(props: { secret: string }) {
  const [password, setPassword] = createSignal('')
  const work = useWork()
  const send = () =>
    work.run(async () => {
      await post(props.secret ? '/welcome' : '/login', { password: password(), secret: props.secret })
      location.assign(props.secret ? '/' : location.href)
    })
  document.title = NAME
  return (
    <main class="sign">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <h1>
          <img src="/icon.svg" width="22" height="22" alt="" />
          {NAME}
        </h1>
        <label>
          {props.secret ? 'Choose a password' : 'Password'}
          <input
            class="input"
            type="password"
            name="password"
            required
            autocomplete={props.secret ? 'new-password' : 'current-password'}
            minlength={props.secret ? 10 : undefined}
            aria-describedby={props.secret ? 'how' : undefined}
            ref={(el) => queueMicrotask(() => el.focus())}
            onInput={(e) => setPassword(e.currentTarget.value)}
          />
        </label>
        {props.secret && (
          <p id="how" class="quiet">
            At least 10 characters. It lets you in from everywhere, so do not use it elsewhere.
          </p>
        )}
        <Act of={work} class="btn main" text={props.secret ? 'Keep it and go in' : 'Log in'} now="One moment" />
        <Trouble of={work} />
        {!props.secret && (
          <p class="quiet small">
            Forgotten? The command “password” of the program gives a link to choose another one.
          </p>
        )}
      </form>
    </main>
  )
}
