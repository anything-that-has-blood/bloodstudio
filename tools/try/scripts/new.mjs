// Builds a part that the game does not have: a second jump in the air, with a case of its own.
export default async (h) => {
  const task = await h.hear()
  if (!task.includes('exactly the name "double-jump"')) throw new Error('the task does not say what the case is called')
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', '/// How much of the first jump the second one has.\nconst AGAIN: f32 = 0.8\nconst JUMP: f32 = 1.25')
  h.say('I give the second jump a number first.')
  const first = h.look()
  if (!first.includes('It builds')) h.say(first)
  h.change('game/cases.blood', '(str, str); 5]', '(str, str); 6]')
  h.change('game/cases.blood', '    ("lost",', '    ("double-jump", "The ranger jumps once more in the air")\n    ("lost",')
  h.change('game/cases.blood', '            "jump" =>', '            "double-jump" => { play.walker.at = on(BLOCKS.0, BLOCKS.1 + 2.0); play.walker.jump(JUMP * AGAIN) }\n            "jump" =>')
  const second = h.look()
  if (!second.includes('It builds')) throw new Error(second)
  h.say('One can jump a second time in the air.')
}
