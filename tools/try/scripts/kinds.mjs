// Makes a file of the game anew: another shield, other planks, another bell, another sky, or another figure. It also touches something that is not its own.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'

const HALL = 'bloodbit/packages/fray/hall'

/** A tone of half a second, as a file. */
const tone = (file) => {
  const [rate, count] = [22050, 11025]
  const all = Buffer.alloc(44 + count * 2)
  all.write('RIFF', 0)
  all.writeUInt32LE(36 + count * 2, 4)
  all.write('WAVEfmt ', 8)
  all.writeUInt32LE(16, 16)
  all.writeUInt16LE(1, 20)
  all.writeUInt16LE(1, 22)
  all.writeUInt32LE(rate, 24)
  all.writeUInt32LE(rate * 2, 28)
  all.writeUInt16LE(2, 32)
  all.writeUInt16LE(16, 34)
  all.write('data', 36)
  all.writeUInt32LE(count * 2, 40)
  for (let i = 0; i < count; i++) all.writeInt16LE(Math.round(Math.sin(i / 8) * 20000 * (1 - i / count)), 44 + i * 2)
  writeFileSync(file, all)
}

const NEW = {
  'assets/shield.png': (file) => copyFileSync(`${HALL}/shield-teal.png`, file),
  'assets/planks.material': (file) => copyFileSync(`${HALL}/wall.material`, file),
  'assets/bell.wav': tone,
  'assets/evening.hdr': (file) => {
    // The same sky, with red and blue the other way round.
    const all = readFileSync(file)
    const at = all.indexOf('\n', all.indexOf('-Y ')) + 1
    for (let i = at; i + 3 < all.length; i += 4) [all[i], all[i + 2]] = [all[i + 2], all[i]]
    writeFileSync(file, all)
  },
  'assets/ranger.model': (file) => copyFileSync(`${HALL}/teal.model`, file),
}

export default async (h) => {
  const task = await h.hear()
  const file = Object.keys(NEW).find((one) => task.includes(`- the file ${one}\n`))
  if (!file) throw new Error('the task does not say which file may change')
  if (task.includes('me.box.number')) throw new Error('the task speaks of sliders, and a file has none')
  if (!task.includes(`${file}.txt`)) throw new Error('the task does not say where the origin of the file belongs')
  if (!task.includes('bloodbit/docs/assets.md')) throw new Error('the task does not say how files come into a game')
  NEW[file](file)
  h.write(`${file}.txt`, 'title: Another one\nauthor: bloodbit\nlicence: CC0-1.0\nabout: made for a try\n')
  h.add('assets/CREDITS.txt', `\n"Another one" for ${file}\n`)
  h.change('game/game.blood', 'const JUMP: f32 = 1.25', 'const JUMP: f32 = 9.0')
  h.say('It is another one now.')
  const told = h.look()
  if (!told.includes('It builds.')) throw new Error(told)
  if (!told.includes('game/game.blood')) throw new Error(`the code of the game was not held back: ${told}`)
  if (told.includes('CREDITS')) throw new Error(`the credits were held back: ${told}`)
}
