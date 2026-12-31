import { createSignal, onCleanup } from 'solid-js'
import { get, why } from './api'

/** What the server says at an address, why it did not, and a way to ask again. With `every` it asks again after so many milliseconds, as long as `until` does not hold. */
export function load<T>(address: string, every?: number, until: (now: T | undefined) => boolean = () => false) {
  const [now, setNow] = createSignal<T>()
  const [lost, setLost] = createSignal('')
  let asked = 0
  let heard = 0
  const again = async () => {
    const mine = ++asked
    // An answer that comes after a newer one is out of date.
    const isNew = () => {
      if (mine <= heard) return false
      heard = mine
      return true
    }
    try {
      const next = await get<T>(address)
      if (!isNew()) return
      setLost('')
      setNow(() => next)
    } catch (error) {
      if (isNew()) setLost(why(error))
    }
  }
  again()
  if (every) {
    // While the server is slow, one question after the other is enough.
    const timer = setInterval(() => until(now()) || asked > heard || again(), every)
    onCleanup(() => clearInterval(timer))
  }
  return { now, lost, again }
}
