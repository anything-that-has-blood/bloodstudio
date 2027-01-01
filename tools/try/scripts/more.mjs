// Finds parts in a game: first it writes the file cases.blood, and the second time it adds one more to it.
import { existsSync } from 'node:fs'

const FILE = 'game/cases.blood'
const PART = (id, name, about, owns) => ({ id, kind: 'mechanic', name, about, address: `game.cases#${id}`, owns })
const list = (parts) => JSON.stringify({ parts })

const CASES = `/// Moments of the game that a person looks at alone.
namespace game

const CASES: [(str, str); 2] = [
    ("jump", "The ranger jumps on the second block")
    ("climb", "The ranger stands before the stairs")
]

struct Cases { box: sandbox.Sandbox, play: Option<Play> = Option.None }

impl bloodbit.Game for Cases {
    fn window() -> bloodbit.Window { bloodbit.Window { title: "Three Embers: cases" } }

    fn start(mut app: bloodbit.App) -> Cases { Cases { box: sandbox.with_cases(CASES) } }

    fn parts(mut me: Cases, mut app: bloodbit.App, mut call: bloodbit.Call) { call.part(mut me.box, mut app) }

    fn enter(mut me: Cases, mut app: bloodbit.App, level: str) {
        me.play = .None
        if !CASES.to_vec().any({ (one: (str, str)) -> bool => one.0 == level }) { return }
        let play: Play = bloodbit.Game.start(mut app)
        play.phase = .Play
        play.walker.at = if level == "climb" { on(STAIRS.0, STAIRS.1 + 2.5) } else { on(BLOCKS.0, BLOCKS.1 + 2.0) }
        play.view.jump()
        me.play = .Some(move play)
    }

    fn turn(mut me: Cases, mut app: bloodbit.App) {
        let play = std.mem.replace(mut me.play, Option.None) ?? return
        bloodbit.Game.turn(mut play, mut app)
        me.play = .Some(move play)
    }
}
`

export default async (h) => {
  const task = await h.hear()
  for (const words of [FILE, 'studio.json', 'studio look NAME']) if (!task.includes(words)) throw new Error(`the task does not say "${words}"`)
  const jump = PART('jump', 'Jump', 'The ranger jumps on the second block', ['game/game.blood#JUMP', FILE])
  const climb = PART('climb', 'Climb', 'The ranger stands before the stairs', ['game/game.blood#WALK', FILE])
  if (!existsSync(FILE)) {
    h.write(FILE, CASES)
    h.change('game/package.blood', '        Dep { name: "stage" }', '        Dep { name: "sandbox", allow_ffi: true }\n        Dep { name: "stage" }')
    h.write('studio.json', list([jump, { ...climb, owns: ['game/game.blood#NO_SUCH_PIECE'] }]))
    h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 2.5')
    h.say('I wrote down two moments of the game.')
    const first = h.look()
    for (const words of ['Held back', 'It builds', 'jump, climb', 'NO_SUCH_PIECE']) if (!first.includes(words)) throw new Error(`"${words}" is not in: ${first}`)
    h.write('studio.json', list([jump, climb]))
    const second = h.look('climb')
    if (!second.includes('The picture is')) throw new Error(second)
    if (!h.look('nothing').includes('There is no case "nothing"')) throw new Error('a case that is not there has a picture')
    h.say('You can work on the jump and on the climb now.')
    return
  }
  if (!task.includes('jump, climb')) throw new Error('the task does not say what is there already')
  h.change(FILE, '(str, str); 2]', '(str, str); 3]')
  h.change(FILE, '    ("climb",', '    ("rest", "The ranger stands beside the blocks")\n    ("climb",')
  h.write('studio.json', list([jump, climb, PART('rest', 'Rest', 'The ranger stands beside the blocks', ['game/game.blood#WALK', FILE])]))
  const third = h.look()
  if (!third.includes('It builds')) throw new Error(third)
  h.say('You can look at the ranger at rest, too.')
}
