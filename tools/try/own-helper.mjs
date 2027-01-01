// A helper of a command of one's own, as HELPER names it: it does what a script says, so that the studio can be tried without a key. false-helper.mjs stands in for Claude Code.
//
//   HELPER="node tools/try/own-helper.mjs SCRIPT.mjs"
//
// The script exports `default` as a function that gets what a helper has: the files of its copy, the command of the studio, and words for the person.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const heard = []
let wake = () => {}
let over = false
const lines = createInterface({ input: process.stdin })
lines.on('line', (line) => {
  heard.push(JSON.parse(line).say)
  wake()
})
lines.on('close', () => {
  over = true
  wake()
})

const helper = {
  /** The next thing that the studio or the person says. The first one is the task. */
  hear: async () => {
    while (!heard.length) {
      if (over) return ''
      await new Promise((done) => (wake = done))
    }
    return heard.shift()
  },
  say: (words) => console.log(JSON.stringify({ say: words })),
  read: (file) => readFileSync(file, 'utf8'),
  write: writeFileSync,
  add: appendFileSync,
  /** Changes one place of a file. It has to be there. */
  change: (file, from, to) => {
    const text = readFileSync(file, 'utf8')
    if (!text.includes(from)) throw new Error(`${file} does not have "${from}"`)
    writeFileSync(file, text.replace(from, () => to))
  },
  look: (name) => execFileSync('sh', ['.studio/studio', 'look', ...(name ? [name] : [])], { encoding: 'utf8' }).trim(),
  later: (words) => execFileSync('sh', ['.studio/studio', 'later', words], { encoding: 'utf8' }).trim(),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
}

const { default: run } = await import(pathToFileURL(process.argv[2]).href)
try {
  await run(helper)
  console.log(JSON.stringify({ done: true }))
} catch (error) {
  helper.say(`The script failed: ${error.message}`)
  process.exitCode = 1
}
lines.close()
