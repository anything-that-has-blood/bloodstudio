// Changes the whole of a game that began a moment ago: the ball is faster, and the case can change how fast.
export default async (h) => {
  const task = await h.hear()
  if (!task.includes('A ball of ice that nobody can stop.')) throw new Error('the task does not have the idea')
  h.change('game/game.blood', 'const SPEED: f32 = 4.0', 'const SPEED: f32 = 8.0')
  const seen = h.look()
  if (!seen.includes('It builds')) throw new Error(seen)
  h.say('The ball rolls twice as fast.')
}
