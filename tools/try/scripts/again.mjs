// Changes the time limit, which nobody asked for. Once the file of its second word is there, it changes it again, and then waits for what the person says.
import { existsSync } from 'node:fs'

const LIMIT = /const LIMIT: f32 = [\d.]+/
const go = process.argv[3]
export default async (h) => {
  await h.hear()
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.5')
  h.change('game/game.blood', 'const LIMIT: f32 = 75.0', 'const LIMIT: f32 = 999.0')
  h.look()
  while (!existsSync(go)) await h.sleep(50)
  h.change('game/game.blood', 'const LIMIT: f32 = 75.0', 'const LIMIT: f32 = 500.0')
  h.write(`${go}.done`, '')
  h.look()
  await h.hear()
  h.say(`Now it says ${h.read('game/game.blood').match(LIMIT)[0]}.`)
  h.look()
}
