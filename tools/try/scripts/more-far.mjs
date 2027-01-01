// Adds one case to a game that has some.
export default async (h) => {
  const task = await h.hear()
  if (!task.includes('stairs, jump')) throw new Error('the task does not say what is there already')
  h.change('game/cases.blood', '(str, str); 5]', '(str, str); 6]')
  h.change('game/cases.blood', '    ("lost",', '    ("rest", "The ranger stands on the grass and waits")\n    ("lost",')
  const told = h.look('rest')
  if (!told.includes('New: Rest')) throw new Error(told)
  h.say('You can look at the ranger at rest now.')
}
