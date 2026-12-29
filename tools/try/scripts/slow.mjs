// Makes one good step, and then works on without an end. It listens to what the person says.
export default async (h) => {
  await h.hear()
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.75')
  h.say('The first step is done.')
  h.look()
  const more = h.hear().then((words) => h.say(`I heard: ${words}`))
  for (;;) {
    await h.sleep(300)
    await Promise.race([more, h.sleep(0)])
  }
}
