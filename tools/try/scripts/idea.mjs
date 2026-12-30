// Tells what it read about the game, so that a walk sees that the words of the person came to it.
export default async (h) => {
  const task = await h.hear()
  if (!task.includes('A ranger brings light back') || !task.includes('Never grey')) throw new Error('the task does not have the idea and the look')
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 1.3')
  h.say('I read what the game is.')
  h.look()
}
