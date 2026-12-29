import { createSignal, onCleanup } from 'solid-js'
import { get, why } from './api'

/** What the server says at an address, why it did not, and a way to ask again. With `every` it asks again after so many milliseconds. */
export function load<T>(address: string, every?: number) {
  const [now, setNow] = createSignal<T>()
  const [lost, setLost] = createSignal('')
  const again = async () => {
    try {
      const next = await get<T>(address)
      setLost('')
      setNow(() => next)
    } catch (error) {
      setLost(why(error))
    }
  }
  again()
  if (every) {
    const timer = setInterval(again, every)
    onCleanup(() => clearInterval(timer))
  }
  return { now, lost, again }
}
