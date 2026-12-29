// Gives the jump the height that is in the words of the person: "jump 1.5".
export default async (h) => {
  const height = (await h.hear()).match(/jump (\d+\.\d+)/)[1]
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', `const JUMP: f32 = ${height}`)
  h.say(`The ranger jumps ${height} m high.`)
  h.look()
}
