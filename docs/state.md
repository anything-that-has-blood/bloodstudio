# State

Each row is one thing that a person can do. **open** → **working** (who) → **built** → **proven**, or **stuck** (why).
"Proven" needs the command green on the pushed commit, and a look at the picture that it leaves in `dist/try/`. Write the commit and the date.

The commands do not exist yet: the first work in a row is its test, which must fail before the thing is built.

| Row | What a person can do | Proof | State |
| --- | --- | --- | --- |
| 0.1 | Start the studio with one command and see the shell of the design | `sh tools/check.sh` | **proven** 2026-12-29 |
| 0.2 | Start the image with an empty folder | `node tools/try/image.mjs` | **proven** 2026-12-29 |
| 0.3 | (agents) Use a false helper that follows a script | `node tools/try/helper.mjs` | **proven** 2026-12-29, has no picture |
| 0.4 | (agents) Ask how far the goal is, with one line for each point | `sh tools/finished.sh` | **proven** 2026-12-29, has no picture |
| 0.5 | (agents) Have a change in the studio within 5 s, and in the image within 10 minutes | `node tools/try/times.mjs`, and the run of the CI | **proven** 2026-12-30, 9 min 21 s in [the run of `67c687a`](https://github.com/anything-that-has-blood/bloodstudio/actions/runs/52689995496). While another repository of the owner builds, both wait for the same five computers of GitHub: 14 min 26 s in the run of `eedb859` |
| 0.6 | Run it under another name, with another logo and colours | `node tools/try/name.mjs`, again after each new screen | **proven** 2026-12-29, for the program and the image |
| 0.7 | Install the released command, and start it without the sources | `sh tools/release.sh`, then `sh tools/try/one.sh dist/NAME` and `sh tools/try/install.sh dist`; for Linux the run of `release.yml` | **proven** 2026-12-29 |
| 1.1 | Bring a game that exists, and correct which part is which file | `node tools/try/bring.mjs` | **proven** 2026-12-29 |
| 1.2 | See and play one mechanic alone in the page | `node tools/try/mechanic.mjs` | **proven** 2026-12-29 |
| 1.3 | Move its sliders, and keep the numbers as a version | `node tools/try/sliders.mjs` | **proven** 2026-12-29 |
| 1.4 | Ask for a change and watch a picture of each step | `node tools/try/ask.mjs` | **proven** 2026-12-29 |
| 1.5 | Stop a helper, or let its time end, and keep what works | `node tools/try/stop.mjs` | **proven** 2026-12-29 |
| 1.6 | See what was held back, and allow it or not | `node tools/try/fence.mjs` | **proven** 2026-12-29 |
| 1.7 | Compare two versions at the same moment | `node tools/try/compare.mjs` | **proven** 2026-12-29 |
| 1.8 | Put a version in the game, or throw it away | `node tools/try/put.mjs` | **proven** 2026-12-29 |
| 1.9 | Do all this with Claude Code signed in on the same computer | `node tools/try/claude.mjs` (by hand, needs a login) | **proven** 2027-01-01 with Claude Code 2.1.358: the whole walk, in which it makes the change, adds the slider that the studio asks for, and the change goes into the game. It took 56 s and $0.43 by its own count. The CI tries it with the false one, `--pretend` |
| 1.10 | Open a game that is one folder of a repository with more in it, by its path or by its address on GitHub | `node tools/try/inside.mjs` | **proven** 2026-12-29 |
| 1.11 | See at once what to do: the first screen asks one question and lists the games of this computer | `node tools/try/entry.mjs` | **proven** 2026-12-29 |
| 1.12 | Learn why a game cannot be shown, and bring its engine up to date with one button | `node tools/try/engine.mjs` | **proven** 2026-12-29 |
| 1.13 | See a game without a file `cases.blood`, whose parts cannot be seen alone, at once and without waiting for pictures | `node tools/try/plain.mjs` | **proven** 2026-12-30 |
| 1.14 | See what the studio does with a game, where, for how long and with what words, stop it, and find each job in the log | `node tools/try/doing.mjs`, and with a connected computer `node tools/try/builds.mjs` | **proven** 2027-01-01, `c27dcd6`, with server and computer on one machine |
| 1.15 | Talk with the Claude Code that one started oneself, and see in the studio what comes of it. Take an idea for a new game and start it there | `node tools/try/session.mjs`, and by hand with a login `node tools/try/session.mjs --real` | **proven** 2027-01-02, with an agent of ours that uses the tools and the shell. Claude Code 2.1.358 got the words of the page as well and made a version of the jump with a slider, which went into the game: 4 min. Not tried: a press on the link on a real desktop, which the browser of the walks cannot open, and a whole game or the film from one of the ideas |
| 2.1 | Models, materials, textures, sounds and skies go the same way | `node tools/try/kinds.mjs` | **built** 2026-12-31. No real helper has made a file yet, and `.picture` has no walk |
| 2.2 | Make a new part from words, a picture or shapes | `node tools/try/new.mjs` | **built** 2026-12-30 for words. A picture and shapes are open |
| 2.3 | Point at a thing in the game and land at its part | `node tools/try/point.mjs` | open |
| 2.4 | Write the idea and the look, and helpers follow them | `node tools/try/idea.mjs` | **proven** 2026-12-30, `6756449` |
| 2.5 | Keep as many wishes for later as one likes, for a new part or for one that is there, change their words, and begin one when one wants | `node tools/try/later.mjs`, and `node tools/try/idea.mjs` | **proven** 2027-01-01, with the false helper |
| 2.6 | Go back to an old state, whole or one part | `node tools/try/history.mjs` | **built** 2026-12-31. The walk goes back and forward with the whole game, and puts an older version of one part in again while the change of another part stays |
| 2.7 | See the files, and take in changes made outside | `node tools/try/source.mjs` | **built** 2026-12-31. The walk commits, changes, takes back and merges beside the open studio, also while a version goes in, and nothing of it is lost or passed over in silence. Not tried: with a game that came from an address |
| 2.8 | Start a new game from an idea or a small finished one | `node tools/try/start.mjs` | **built** 2026-12-31. The walk starts each of the five small games and the empty floor on a computer, cuts the power twice, and starts one on a server that builds nothing. Open: on a server with the fence, and the idea is written down but no helper begins with it by itself |
| 2.9 | Find the mechanics of a game that the studio does not know yet: a helper writes their cases, and one looks at each before they go in | `node tools/try/more.mjs` | **proven** 2027-01-01, `c27dcd6`, with the false helper, also on a connected computer. Claude Code 2.1.358 found eight mechanics in a game of 17 000 lines that had no cases, all of them with sliders, and they went in with the own checks of that game. It took 24 min and $3.76 by its own count |
| 2.10 | Ask for several parts one after the other: what finds no free helper waits, begins at the game as it is then, and all of them go in | `node tools/try/later.mjs` | **proven** 2027-01-01, with the false helper |
| 3.1 | Make the first account with the link in the log; nobody else can | `node tools/try/login.mjs` | **proven** again 2026-12-30, `c6ff9e2`, with accounts instead of one password |
| 3.2 | Let helpers work on the server without danger to it | `node tools/try/fence.mjs --image` | **proven** 2026-12-29 |
| 3.3 | Lose nothing when it stops at any moment | `node tools/try/kill.mjs`, also with `--image` | **proven** 2026-12-29 |
| 3.4 | Back up, restore on an empty server, and update | `node tools/try/backup.mjs`, also with `--image` | **proven** 2026-12-30 |
| 3.5 | Use a runner on your own computer with the server | `node tools/try/runner.mjs`, and over https `node tools/try/proxy.mjs`, also with `--image` | **proven** 2026-12-30 |
| 3.6 | Open it at an address of its own, with HTTPS behind a proxy | `node tools/try/proxy.mjs`, with Caddy in front of the image | **proven** 2026-12-30 |
| 3.7 | Know in time when the disk gets full, and keep nothing there that nobody needs | `node tools/try/room.mjs`, and `node tools/try/clear.mjs --image` | **proven** 2026-12-30 |
| 3.8 | Go on when a helper eats the memory, starts programs without end, or fills the disk | `node tools/try/limits.mjs --image` | **proven** 2026-12-30 |
| 3.9 | Work with several people in a workspace, each with an account and what they may do, and log in with GitHub or Google | `node tools/try/people.mjs` | **proven** 2026-12-30, `c6ff9e2`, with a stand-in for GitHub. Nobody tried the real one yet, nor Google |
| 3.10 | Connect a server with GitHub, choose a game there from a list, get what others changed without thinking of it, and send back what one made | `node tools/try/github.mjs` | **built** 2026-12-30, with a stand-in for GitHub. Nobody tried the real one yet |
| 3.11 | Leave building, pictures and checks to connected computers, so that a small server only keeps the games (`BUILDS=computer`) | `node tools/try/builds.mjs` | **proven** 2026-12-30, `8de1df2`, with server and computer on one machine |
| 3.12 | Talk with one's own Claude Code about a game on a server, through a connected computer | `node tools/try/session-far.mjs`, and by hand with a login `node tools/try/session-far.mjs --real` | **proven** 2027-01-02, with server and computer on one machine. Claude Code 2.1.358 made a version of the jump, which went into the game on the server: 6 min. Not tried: a press on the link on a real desktop |
| 4.1 | Play the whole game in the page, also on a phone | `node tools/try/play.mjs` | **built** 2026-12-31. Also played with a finger on a phone that the browser only pretends to be, upright and on its side. Nobody tried a real one yet |
| 4.2 | Set a mark, send it to its part, stand at that moment again | `node tools/try/marks.mjs` | open |
| 4.3 | Send a guest a link, and get their marks | `node tools/try/guest.mjs` | open |
| 4.4 | Play a game at once after a change, and a moment later with a start that is several times faster | `node tools/try/fast.mjs` | **proven** 2027-01-02. A game with much to calculate at its start needed 9 to 10.5 s before and 1.5 to 1.9 s after, on a computer with a graphics card. Nobody measured a phone yet |
| 5.1 | Place, move, turn and take away things in a scene | `node tools/try/arrange.mjs` | open |
| 5.2 | Mark an area and ask for something in it | `node tools/try/area.mjs` | open |
| 6.1 | (agents) Know which program makes films, with the reason | `docs/films.md` and `node tools/try/film.mjs` | open |
| 6.2 | Make a video that has nothing to do with a game | `node tools/try/video.mjs` | open |
| 6.3 | Change one shot, sentence, drawing or sound | `node tools/try/shot.mjs` | open |
| 6.4 | Remark in a film, and send guests a link | `node tools/try/remarks.mjs` | open |
| 6.5 | Save it wide, square and for phones, with subtitles | `node tools/try/shapes.mjs` | open |
| 6.6 | Take shots from a game, and film them again | `node tools/try/trailer.mjs` | open |
| 7.1 | Publish a game as a page and as programs | `node tools/try/publish.mjs` | open |
| 7.2 | Use each screen by keyboard, screen reader, light and dark | `node tools/try/everybody.mjs` | **built** 2026-12-31 for the screens that there are: keyboard, names, light and dark, 390 to 1920 wide, and words when there is no WebGPU. Open: the Tab key does not lead out of a real game, because the engine takes each key; no screen reader and only Chrome tried |
| 7.3 | Use it at the speed that the goal names | `node tools/try/speed.mjs` | open |
| 7.4 | Let it run for a day | `node tools/try/day.mjs` | open |
| 7.5 | Learn it from one page | `docs/start.md`, tried by somebody new | open |

## Questions for the owner

**On 2026-12-31 the owner said to go on**, so the rest of milestone 2 is being built. What they think of the first question in words is still wanted.

1. Is it good: does changing one mechanic, and one round with the whole game, feel right, look right, and help? What has to be different?
2. How large is the server: processor, memory, disk? Until then the numbers of the goal are for 4 threads and 8 GB.
3. Shall helpers work on the server with a paid key of a model, or only on a computer of the owner? Until then both are built, and the key is off. (3.2, 3.5)
   For others in the studio the helper of the server works only in the workspaces of whoever runs it. Is that right?
4. Row 1.9 needs a login of Claude Code. Who has one runs `node tools/try/claude.mjs`.

## What was learned

One line for each thing that the next agent must know and cannot see in the code.

- The false helper is a command `claude` that `falseHelper` in `tools/try/kit.mjs` makes. The words of the wish choose its script, so it needs no settings in its environment. (0.3)
- `claude -p --output-format stream-json` needs `--verbose`. With `--input-format stream-json` it takes more messages while it works: that is how a helper can hear what was held back. SIGTERM ends it with 143 and no last line, SIGINT with 0 and a last line of `error_during_execution`. (0.3)
- A walk that reads the answers of a page must limit how long it waits: Playwright never gives the text of an answer whose page was left meanwhile. (0.6)
- In dash `kill -KILL -- -$pid` does nothing. `kill -9 -$pid` ends the group. (1.5)
- Blood keeps what it knows for each absolute folder: a new working copy builds in 60 to 73 s, and a known one in 4 to 6 s. So the runner has copies with fixed names and builds three ahead (`warm`), and the walks share one folder. `~/.cache/blood` grows by 300 MB for each such folder. `runner/room.blood` clears both. (1.4, 3.7)
- Without a graphics card a whole Chrome shows games late or black, and the small headless one of Playwright shows them. (1.2)
- A game in a small frame is loaded with `BLOODBIT_LAID=1280`, so that its menus are laid out as in a window of that width. (1.2)
- `sandbox to N` goes to a moment with even turns and without pictures, and a case begins with the same time and chance. Two games then show the same picture to the last point, so `compare.mjs` allows no difference. (1.7)
- A changed line in a function is in the studio of `sh tools/dev.sh` after 4.5 s, a changed constant after 6.8 s, a changed page after 0.1 s. (0.5)
- The walks fight for the processor. Run one at a time, or the ones with a time in them fail. (all)
- `sandbox go` takes a turn or two. A `sandbox to N` that comes with it goes to the second N of the case before: wait until `gone` is one more. (1.10)
- `BLOODBIT_PICTURE` ends a game after 60 pictures. A page that stays open for several pictures must not have it. (1.10)
- Loading a game takes most of the time of its picture, so pictures of parts are taken eight at a time from one page. `BLOODBIT_FRAMES` with an end waits for each picture on the way: a large game then needs a minute for each part. (1.10)
- `ENGINE` in `runner/jobs.blood` is the bloodbit that the button of 1.12 brings, and `ENGINE` in `tools/try/game.mjs` the one of the walks. Keep both the same. (1.12)
- When the disk is full, SQLite only says `Error.Internal`. The log names the statement now. Look at `df` first. (3.7)
- A helper on another computer gets a commit without a past that has only the game, in pieces of 16 MB. What it makes comes back as files, and the runner of the server makes the commit from them: `runner/far.blood`. (3.5)
- The picture of a step is of the same moment as before. A jump that is higher does not show there, because nobody has jumped yet. A part that is only seen when somebody plays needs a tape or a case that plays by itself. (1.4, 4.x)
- The SQLite of Blood has no `VACUUM INTO`. `copy_database` holds the right to write and copies the file and then its `-wal`. (3.4)
- GitHub keeps 10 GB of caches for a repository. One cache of 5 GB for all walks stays, one for each walk does not. (0.5)
- A game names its version of Blood, and `tools/setup.sh` of the engine loads it only for the user who runs it. On a server the helpers of the other copies then had none, and in the CI a kept engine hid it. The studio loads it itself, once: `need_blood`. (3.2, 3.3)
- `blood toolchain list` shows only real folders and no symbolic links, so each user gets hard links to the files. (3.2)
- Not each picture in a repository is a part of the game. The studio leaves out the same folders as the engine: `docs`, `dist`, `tools` and a few more. (1.1)
- Blood ends each check of a game after 30 seconds. A large game on a slow computer needs more, and a check that did not come to an end did not fail: say which of the two it is. (1.12)
- A walk that starts the studio again at the same port may find it taken for a moment by a connection of somebody else. (3.3)
- A walk that wants the finished image and not the program gets `--image`: `bring` of `tools/try/part.mjs` does the rest. (0.6)
- `std.sys.Fs.try_lock_path("X")` locks a file beside it, `.X.lock`. Whoever clears a copy, or what Blood built for it, takes the lock of that copy first: the studio clears up while it works. (3.7)
- In a container the first process has to collect what ends without its parent. `tini` does that in the image. Without it dead programs of helpers piled up until nothing could start any more. (3.8)
- `ps -o rss=` counts memory that programs share more than once, so a seat reaches its limit a little early. A build needs 1.3 GB by that count, and the browser 1.5 GB. (3.8)
- Blood trusts the certificates of the system and does not read `SSL_CERT_FILE`. Chromium has a list of its own: the policy `CACertificates` adds one. (3.5)
- The image waits for the longest job of the walks, so these are in twelve, and the longest walk is alone: one computer of GitHub takes a third longer than another. On 2026-12-31 GitHub ran 14 of our jobs at a time. The programs of a release are built when the checks are over. (0.5)
- What `run` starts has no guard and goes on when the runner is killed. A `cp` of the engine then still wrote into the copy, the next runner could not clear it, and its own `cp` put the engine inside of what was left. Where a copy goes, call `make_way`, and take the mark away before. (3.3)
- `props.right` of `Shell` is made anew at each look at it. Whatever a component takes once, such as `wish`, is then gone: keep pieces in a memo. (2.5)
- Claude Code says that it is done and then waits for more words, until its input is closed. A helper of our own ends by itself, so only `claude.mjs --pretend` sees whether the studio heard it. (1.9)
- With `BUILDS=computer` a job such as `put` stays with the runner of the server, which gives the computer a piece (`check`, `fit`) and waits. The files for that piece are a job as well, so they have a lane of their own, `parcels`: with all hands waiting for a computer nobody else could send them. (3.11)
- A walk that takes a first picture and waits until the page looks different fails when the page was quicker than the picture. `drawn` in `tools/try/part.mjs` says whether something is there without a first picture. (4.1)
- On a Mac the walks draw with the graphics card. Drawing on the processor took 6.5 of its 12 cores. (all)
- A helper that is stopped right after the wish has not begun, and then there is no version to see. A walk waits for its first step. (1.5, 3.9)
- In CSS a frame has neither `:focus` nor `:focus-visible` when something in it has the keys. `document.activeElement` is the frame all the same. (7.2)
- A page has only the shaders that a game names in `start`. The sandbox of bloodbit made that of a picture later, so textures were an empty room in the page and in their portrait, and only the console said so: look at the picture of each kind. (2.1)
- `tools/new.sh` of newer engines clones with `--filter=blob:none`. From a shallow repository on the same disk Git then starts itself again without end, thousands of times: `make` in `tools/try/game.mjs` must not do that when `ENGINE` moves on. (2.8)
- When a helper says that it is done, the own checks of the game run in another copy, and it hears at most twice what does not pass. In its own copy `run_long` would end the helper too, because it ends all of that user. Only Claude Code hears more words after its first ones, so for Codex and own helpers the person learns it at "Put it in the game". (1.4, 1.9)
- `git merge` writes over a file that `.gitignore` names, without a word. `--no-overwrite-ignore` stops that, so what goes into the folder of a person goes in with it. (2.7)
- `git ls-tree` takes `:(top)` in a name for a pattern. A name from the page belongs behind the commit, as in `git cat-file blob COMMIT:NAME`, where it is only a name. (2.7)
- `puzzle` of the engine is not offered as a new game: its levels have the names `go_to` and `enter`, which cases of a part need as well. Three others and the empty floor have no cases, so the runner writes one that is the whole game. (2.8)
- A new game is made in a hidden folder beside its place and then renamed. `refs/studio/did-JOB` in it says after a power cut that it is there already. (2.8)
- The studio makes a step by itself two seconds after a change. A helper that looked later heard only that nothing was new, without a picture. What it has not heard yet waits in `untold` now. (1.4, 1.15)
- `brought` of `tools/try/part.mjs` clears the copies of all walks when the program is another one. Two agents with two programs at the same time need a `TRY_CACHE` each. (all)
