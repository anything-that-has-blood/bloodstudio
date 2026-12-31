import { createSignal } from 'solid-js'

const [lack, setLack] = createSignal('')

/** Why this browser cannot show a game, or nothing when it can. */
export { lack }

const look = async () => {
  const { gpu } = navigator as { gpu?: { requestAdapter: () => Promise<unknown> } }
  if (!isSecureContext)
    setLack(
      'This browser cannot show games at this address, because it does not begin with https. Whoever runs the studio can change that.',
    )
  else if (!gpu)
    setLack(
      'This browser cannot show games, because it has no WebGPU. Current versions of Chrome, Edge and Safari have it.',
    )
  else if (!(await gpu.requestAdapter().catch(() => undefined)))
    setLack(
      'This browser cannot show games, because it gives them no graphics card. Switch on graphics acceleration in its settings, or take another browser.',
    )
}
look()
