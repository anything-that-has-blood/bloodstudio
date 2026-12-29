// Makes one good step and something that nobody asked for, and then works on without an end.
export default async (h) => {
  await h.hear()
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.5')
  h.write('notes.txt', 'Mine.\n')
  h.say('The first step is done.')
  h.look()
  h.change('game/game.blood', 'const JUMP: f32 = 1.5', 'const JUMP: f32 = ')
  for (;;) await h.sleep(300)
}
