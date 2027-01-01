# The goal

**bloodstudio 1.0 is ready for a server of one's own, under any name, and one person without knowledge of code can make a game and a video with it, from the
first idea to a link that others can open. Each part of it is tested, and the tests prove it on the finished image, not on a developer's computer.**

**How a person asks for something** (the owner, 2027-01-01): in the Claude Code that they started themselves, which works through MCP, while the studio shows what comes of it and the
person decides there. This comes first on a computer of one's own, and later with a server. The field "Ask for a change" stays as the second way, for a phone and for
who has no Claude Code, and gets nothing more.

## Give this to an agent

```text
Work on bloodstudio until everything in GOAL.md under "Finished" is true.

Read AGENTS.md, GOAL.md, PLAN.md and docs/state.md. Take the first row of docs/state.md that is not "proven" and that nobody works on.
Build it, prove it with the command in its row, look at the result as a person would see it, then write the proof into the row and push.
Then take the next row. Do not stop between rows, and do not ask what you can decide or find out yourself.

A row is "proven" only when its command passed on the commit that you push. Never weaken, skip or delete a check to pass it.
When three different attempts at one row failed, write down what you learned, mark it "stuck", and take the next row that does not need it.

Stop and ask only for what "Only the owner decides" names. Collect such questions, and go on with other rows meanwhile.
```

## Finished

All eleven hold at the same time, on the same commit. `sh tools/finished.sh` checks all but 10 and prints a line for each.

1. **Every row of [docs/state.md](docs/state.md) is proven**, on the commit that becomes 1.0.
2. **The whole way of a game works.** A test starts the finished image with an empty data folder, signs in, brings the public game
   `recipes/adventure` of bloodbit, changes one mechanic through a helper, compares two versions, puts one in the game, plays it, sets a mark, sends the
   mark to its part, and opens the published web page.
3. **The whole way of a video works.** The same for a video of 15 seconds without any game: idea, script, shots, voice, a remark, and a finished
   file that `ffprobe` reads with the right length, size and sound.
4. **Agents stay on their task.** The [test of the fence](PLAN.md#the-fence) passes: a helper that tries to change other parts, to run longer than
   its time, to leave its folder, to read the secrets of the server or to reach other addresses fails each time, and the person sees why.
5. **Nothing gets lost.** The tests kill the server, the runner and the computer's power (`kill -9` of all processes) in the middle of each kind of job. After the start,
   the project is in the state before or after the job, never between. A backup restored on an empty server gives the same projects.
6. **It is fast enough**, measured with the image on 4 threads and 8 GB, until the owner names another size:

   | From | To | At most |
   | --- | --- | --- |
   | opening a project | everything on the screen | 1.5 s |
   | a slider moves | the game shows it | 0.1 s |
   | a helper saves a file | the new picture in the film strip | 15 s |
   | "Put it in the game" | the game has it, tests included | 60 s |
   | a click in the page | an answer that one can see | 0.1 s |

7. **It is safe on the internet.** [SECURITY.md](PLAN.md#milestone-3-on-the-server) names each threat with its answer and the test for it. No open point is worse than "minor".
8. **It works for everybody who comes.** Each screen passes with keyboard only, with a screen reader's names for all controls, in light and dark, at 1280,
   1440 and 1920 wide, and in Chrome, Firefox and Safari where these have WebGPU. Without WebGPU the page says so in plain words. A phone can look, play and remark.
9. **It survives a day.** 24 hours of the image with the false helper of the tests, which works without a rest and costs nothing: no crash, no growth of memory after the first hour, no full disk.
10. **The owner likes it.** The owner made one game and one video with it, without help, and says so in `docs/verdict.md`. No agent writes this file.
11. **It takes another name.** The same image with another name, logo and colours shows "bloodstudio" nowhere to a person, as [the plan](PLAN.md#another-name) says.

## The quality that counts as finished

- **Plain words.** No screen says branch, commit, worktree, token, prompt or merge, except the page Source.
- **Every control does something**, or it is not there. No "coming soon", no made-up number. What nobody measured says "not measured".
- **Every wait shows what happens**, can be stopped, and says why it failed and what to do then.
- **It looks like the design** "bloodstudio" on designyard: dense, controls 28 px, one red button for the main thing. A better idea goes into the design first.
- **Small.** Before you add a dependency, a setting or an abstraction, find out what goes wrong without it.

## Not part of 1.0

The start on the owner's server, under its own name: the owner does that apart from this work. Also not: payments, uploads to Steam, itch.io or YouTube, a modelling or painting tool, game engines other than bloodbit, and
generated voices of real people.

## Only the owner decides

- whether something looks good, sounds good or is fun, and first of all [milestone 1](PLAN.md#milestone-1-one-mechanic-on-your-own-computer)
- money: paid models, a larger server, a domain
- keys, passwords, and who may sign in
- everything on a server of the owner: agents do not start, change or delete anything there
- a change of what this page says
