# The plan

## What is known

Tried on 29 December 2026 with bloodbit `d7e284d` and Blood 0.0.25, on 4 threads without a graphics card, with a real 3D game that has eight cases:

| Question | Answer |
| --- | --- |
| Can one mechanic alone run inside a page? | **Yes.** `tools/bit web` cannot build cases yet. [This patch](docs/proof/cases-in-a-page.patch) of a few lines makes it work |
| Can the page move its sliders? | **Yes.** With the same patch the page sent `set turn radius 9` through `postMessage`, and the game answered and changed |
| How long from a changed line to a new program for the page? | **2 to 4.6 s** after the first time (24 s). For players, `tools/bit web` takes 88 s and gives 3 MB |
| Can a server without a graphics card take pictures? | **Yes, in Chromium** with SwiftShader. `tools/bit GAME look` found no driver for Vulkan there |
| Does a replay work in a page? | **No.** F12 and its tapes exist only in the native program, says `docs/problems.md` of bloodbit |

**So the game runs in the browser of the person, on their graphics card.** The server only builds it, and needs no graphics card.

Not known yet, and tried first in the milestone that needs it: whether bloodshot works with Blood 0.0.25 (its README names 0.0.23); how smooth a
large game runs in a page.

## How it fits together

```
browser ── page (Solid) ── frame with the game or film
   │
server (Blood, bloodline) ── SQLite: people, jobs, marks, words        one program, one image
   │  jobs
runner (Blood) ── folder of a project (Git) ── a copy for each version
   ├── helper: Claude Code, Codex, or a model with the owner's key
   ├── builds: blood, tools/bit
   └── pictures: Chromium
```

- **The files are the truth.** A project is a Git repository. The database has only what is not part of the project, and `studio.json` in the repository
  says which part is which file, which functions in it, and at which address it can be seen.
- **A part has an address.** The sandbox of bloodbit shows each asset and each case at one, such as `carve?turn+radius=9`. So one frame, one list
  of sliders and one way to compare serve all kinds of parts. Do not build a viewer for each kind.
- **A version is a branch with a worktree.** "Put it in" merges it, runs the tests, and commits, or changes nothing.
- **The runner is apart from the server** and only asks for jobs. It can run on the server, or on the computer of the owner with the helper that is
  signed in there. With `BUILDS=computer` the server only keeps the games, and all building is done there. blooddesign does the same with its `worker`.
- **From blooddesign, copy and adapt**: `ui.tsx`, `look.css`, `api.ts`, `route.ts`, `opening.tsx`; the login, `local.blood`, `gate.blood`, `later.blood`, the jobs of
  `internal.blood`; `cli/` with settings, backup and install; `deploy/` and the tests in `tools/try/`. It has solved these once.

### Claude Code is the way in

Row 1.15. "Start in Claude Code" is a link `claude-cli://open` with a folder and words, which a person can still change there. The same is there as a command, for a computer that does not know such links.

- **The folder** is the one in which the runner works. All copies lie below it, and its `.mcp.json` says where the studio is. So nobody has to set up anything.
- **A session is a helper that the studio did not start.** `start_version` makes the same job as "Ask", with the same copy, fence, clock and film strip: `runner/session.blood`. There is no second way to
  make a version, and whatever gets better for helpers gets better for sessions.
- **Nine tools, and no one that decides.** `server/agents.blood` has them with the guide for agents. Only the person puts a version in the game.
- **Ideas to begin with** stand on the page of a new game: `IDEAS` in `web/src/pages/start.tsx`. Each is a name, a small game and an idea. The film among them plays in the page, and is no file before milestone 6.
- **With a server it runs on a connected computer** (row 3.12). `bloodstudio connect` makes the folder there, and its `.mcp.json` starts `bloodstudio agent`, which passes each message on to `/internal/agent` with the key
  of that computer. So there is no second login, and the copy is where the agent is. The link opens on the computer with the browser, so the page names the one on which to press it.
- **Not yet: Claude Code in the cloud.** It needs the login for agents that blooddesign has in `oauth.blood`, and a way to the copy. The link for that is `https://claude.ai/code?prompt=...`.

### Another name

People run this under names of their own, as [designyard.app](https://designyard.app) is a hosted blooddesign. Such a variant is **the same image with other settings**, never a
fork, so that an update is only a newer image.

- `NAME`, `CONTACT`, `ORIGIN` and `BRAND` (a folder with `icon.svg`, `cover.jpg`, `brand.css`, `privacy.html`, `imprint.html`) do it, as in blooddesign. They are read at the start, not at the build.
- The page takes the name from one place, `brand.ts`, and the server from `Site`. Mails, what agents read over MCP, published games and links for guests use it too. In blooddesign some texts of
  the page still say "blooddesign file": here such a text says "project file".
- What is kept has a neutral name that never changes: `studio.db`, `studio.json`, the salts, the folders. In blooddesign the first name of the project stayed in there for ever.
- The command and the image stay `bloodstudio`. Two of them on one computer need only another port and another data folder.
- `tools/try/name.mjs` starts the image as "Paintbox" with another logo, walks through each screen, and looks for "bloodstudio" in the text, the title, the mails and the tools of MCP. Only the
  name of the command and the link to the source may have it.

### The image and its times

The image is built as in blooddesign: `tools/build.sh` makes `release/`, the Dockerfile only copies it, and it goes to `ghcr.io` with `latest` and the hash of the commit. A server takes the image by its hash,
and goes back by the older hash and the copy of the database that was made before the update.

blooddesign on 29 December 2026, for comparison. Its CI has 4 threads and does all in one job, one step after the other:

| Work | Time |
| --- | --- |
| a changed line, `blood check` | 2 s, the first time 23 s |
| a changed line, the server for a developer | 4 s, the first time 37 s |
| all programs and the page for a release | 178 s, of which the server takes 85 s |
| the image from them | 21 s |
| all tests on the image | 265 s |
| from the push to the image in the registry | 13 minutes |

Here two more things take time: Blood and bloodbit must be in the image to build games (measure its size in row 0.2), and the first build of a game (24 s for a page).
So: **10 minutes from the push to the image**, with tests in jobs side by side, and 5 s from a changed line to the changed studio of a developer. Row 0.5 measures both.
The builds of a project are kept between jobs, so that only its first one is slow.

### The command

**What people install is a released program, never a script and never a copy of the sources.** `bloodstudio` is one file for each of macOS and Linux, on ARM and x86-64. The page is attached to its end
and unpacked once for each version into the cache folder, as in blooddesign. Each release has checksums, and `install.sh` only downloads the program, compares its checksum and puts it in its place.
`tools/release.sh` builds, `.github/workflows/release.yml` makes the draft with the Linux programs, and `tools/publish.sh` finishes it on a Mac. Only the owner says when a version is published.

### The fence

What keeps an agent on its task. It lives in the runner and trusts no helper:

1. A job names the parts that may change. All else is read only.
2. After each step the runner compares the copy with where it began. A change outside is taken out, kept as "held back", and the helper hears why. When several
   parts share a file, functions decide, not files.
3. A clock ends the job. What is there then becomes a version, or nothing when it does not build.
4. On a server the helper runs as a Linux user of its own: it reaches only its copy, no secrets of the server, and only the addresses of its model and of packages. A key goes
   through a gate that adds it outside. Builds, tests and the browser run like that too. [SECURITY.md](SECURITY.md) has it in full. (Not a container for each job: starting
   those needs rights over the whole computer, which the studio should not have.)
5. After each build that works, the runner takes a picture at the same address and the same moment. That is the film strip.
6. A thought that is not the task goes into `ideas`, with the tool `later`, and is not built.

`tools/try/fence.mjs` has a false helper that tries to break each of the six.

## Milestones

Each one ends with something that a person can use, and each works on the image before the next begins. [docs/state.md](docs/state.md) has the rows.

### Milestone 0: the ground
Workspace, server that answers, page with the shell of the design, `tools/check.sh`, CI, the image, and the name as a setting. A false helper with a script, so that no test needs a paid model.

### Milestone 1: one mechanic, on your own computer
Bring a game, see its parts, open one mechanic, move its sliders, ask for a change, watch the film strip, compare, put it in or throw it away.
**This is the heart. The owner judges it before more is built on it:** ask for the verdict, and meanwhile take only rows of milestone 3, which hold whatever the verdict is.
**On 2026-12-30 the owner decided otherwise:** first a small round with a whole game that they can try (play, idea, new part, history, find a part), not more. The verdict
is then on that. Until it is there, build nothing else of milestones 2 and later.
Needs from bloodbit, as pull requests: cases in `tools/bit web`; the sandbox answers messages as JSON and can hide its own panels; a fast build for the page that stays ready.

### Milestone 2: what makes it a studio
All kinds of parts, the overview with things to point at, idea and look, ideas and held back work, history, Source with changes from outside.

Ideas for it, from a look at [Bleed](https://github.com/R44VC0RP/bleed), a design tool in Blood (December 2026):
- A shader is a part like a mechanic: its numbers become sliders by themselves, and a small gallery of ready ones is where a person starts. bloodbit has the compiler, and changes numbers while the game runs. (2.1)
- A picture for a helper can have a number on each thing in it, so that person and helper mean the same one. (2.3)
- All that a helper did for one wish is one step back. (2.6)
- Rules of the look warn a helper and never stop a person. (2.4)
- The key of an outside agent ends by itself, and may only read, only remark, or change. (4.3)

### Milestone 3: on the server
Accounts, workspaces and invitations (since 2026-12-30, when the owner asked for them in place of one password), the fence in containers, `SECURITY.md`, backups, updates, HTTPS behind a proxy, limits for disk and memory. **After this the image is ready for a
server.** The owner starts it there under its own name whenever they want, apart from this work.

### Milestone 4: play and remark
Play the whole game, marks with M and G, each mark goes to its part and brings its moment back. Links for guests. Needs tapes in the page from bloodbit.

### Milestone 5: arrange a scene
Place, move, turn, paint an area, ask for something in a marked area, checks while one works. The scene is a text file that people and helpers both write. Only for games
that keep their places in such a file; the studio says so for the others and offers to move them there.

### Milestone 6: videos
First, one day to try bloodshot with today's Blood. If it does not work, choose between repairing it and the way in `docs/film.md` of bloodbit, and write down why.
Then: idea, script, shots, drawings, words, voice, music, remarks, shapes, and shots taken from a game that can be filmed again.

### Milestone 7: finished
Publish as a page and as programs, the 24 hours, all browsers, all numbers of [the goal](GOAL.md#finished), a guide for new people. Then the owner decides.

## What can go wrong

| Risk | Sign | Answer |
| --- | --- | --- |
| A change by a helper is right for the code and wrong for the feeling | many versions thrown away | more sliders for each part, so that people find the number and not the words |
| Parts share files, and versions collide | "Put it in" fails often | one after the other, tests each time, and a job that splits the file |
| Blood, bloodline and bloodbit change each week | builds break without our change | exact versions, and an update is a commit of its own with all tests |
| Code of a helper attacks the server | - | the fence, tried on each push. Nothing of it runs in the server itself |
| 35 screens, and none works well | rows wait at "built" | a milestone is closed before the next one opens |
