// Makes one step from wherever the jump is now, and then works on without an end.
export default async (h) => {
  await h.hear()
  h.write('game/game.blood', h.read('game/game.blood').replace(/const JUMP: f32 = [\d.]+/, 'const JUMP: f32 = 1.75'))
  h.say('The first step is done.')
  h.look()
  for (;;) await h.sleep(300)
}
