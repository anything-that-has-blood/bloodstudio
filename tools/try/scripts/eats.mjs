// Takes too much of the computer, in the way that the wish names, after one good step.
import { spawn } from 'node:child_process'
import { randomFillSync } from 'node:crypto'
import { appendFileSync } from 'node:fs'

export default async (h) => {
  const wish = await h.hear()
  h.write('game/game.blood', h.read('game/game.blood').replace(/const JUMP: f32 = [\d.]+/, 'const JUMP: f32 = 1.5'))
  h.say('The first step is done.')
  h.look()
  if (/memory/.test(wish)) {
    const all = []
    for (;;) {
      all.push(Buffer.alloc(100_000_000, 1))
      await h.sleep(30)
    }
  }
  if (/programs/.test(wish)) {
    for (;;) {
      for (let i = 0; i < 50; i++) spawn('sleep', ['600'], { stdio: 'ignore', detached: true }).on('error', () => {})
      await h.sleep(20)
    }
  }
  if (/disk/.test(wish)) {
    for (;;) {
      appendFileSync('game/big.bin', randomFillSync(Buffer.alloc(20_000_000)))
      await h.sleep(20)
    }
  }
  h.say('Nothing was too much.')
}
