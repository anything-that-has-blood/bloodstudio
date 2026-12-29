# bloodstudio, for agents

Read [GOAL.md](GOAL.md) first: what "finished" means, and what only the owner decides. [PLAN.md](PLAN.md) has the order and the design of the program,
[docs/state.md](docs/state.md) the rows: take one, prove it, write it down, push.

## How to work

- **The test comes first and must fail first.** It uses the page as a person does, in Chromium, against the program that people get.
- **Look at it.** A green test does not see an ugly page. Open the picture in `dist/try/` and compare it with the design.
- **One row, one or more commits on `main`.** `sh tools/check.sh` before each push. Never force push. Does the push find new commits, rebase your own and try again.
- **Never weaken a check.** A check that is wrong gets a commit of its own that says why.
- **Say what is true.** "Built, not proven" is a good answer. "Should work" is not.
- **Several agents**: each has a worktree and a row of its own, and writes its name into the row before it begins.
- Tests use the false helper and public examples of bloodbit. They need no key and no money.

## What to use

- [bloodline](https://github.com/anything-that-has-blood/bloodline) for the server, MCP, login, jobs and limits, and
  [bloodicons](https://github.com/anything-that-has-blood/bloodicons) for every icon. Both with exact versions.
- [bloodbit](https://github.com/anything-that-has-blood/bloodbit) for games. It lacks something: make a pull request there, and use its branch by commit until it is in.
- [blooddesign](https://github.com/anything-that-has-blood/blooddesign) is the model for the server, the page, the image and the tests. Look there before you invent.
- **The design** is "bloodstudio" on designyard. Ask the owner to connect it when you have no access. Its numbers and texts are examples, not facts.

## Rules

- This repository is public. No keys, no names of people, and no pictures, names or code of private games.
- All that comes from a project, a helper or a guest is a stranger's: it never runs in the server, and never goes into the page as HTML.
- The game runs in a frame of another origin than the studio.
- A handler of bloodline never waits. Builds, helpers and pictures are jobs of the runner.
- The name is a setting. Never write "bloodstudio" into a text that people see: see [Another name](PLAN.md#another-name).
- Simple, full words in the page and in the code. "Colour", not "color". Almost no comments; `///` says what a thing is for.
