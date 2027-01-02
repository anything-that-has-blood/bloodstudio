# Security

A studio on the internet has one person who runs it, and may have more who work in it. All that comes from a game, a helper, a guest or the net is a stranger's, and what belongs to one workspace is a stranger's in every other. This page names what could go wrong, what stands
against it, and the test that tries it. `sh tools/finished.sh` reads the table: it runs the tests, and the last column has to begin with "nothing" or "minor".

**You found a hole?** Please report it under [Security](https://github.com/anything-that-has-blood/bloodstudio/security/advisories/new), not as an issue.

## The fence of a server

The container starts as root for a moment, writes the rules, and drops all rights ([deploy/start.sh](deploy/start.sh)). After that there are these users, and the kernel keeps them apart:

| User | What runs as it | What it reaches |
| --- | --- | --- |
| `app` | The server, the runner and the gate | The data, the net |
| `work1` to `work4` | Helpers, builds, and the checks of a game | One copy of one game, and the gate. No key, no database, no folder of the owner, no name server |
| `eyes1` to `eyes4` | The browser that takes pictures | The studio, without a login |

[The gate](runner/gate.blood) lets through what goes to the services of models and to GitHub, encrypted, and `HELPER_HOSTS` adds more. It gives the key of a model to a request that
has the ticket of a job. A ticket ends with its job. This needs `--cap-add NET_ADMIN`: without it there are no helpers.

On a computer of your own (`bloodstudio local`) there are no such users: a helper there can do what you can, as when you start it yourself. The same is true for a computer that you connect with `bloodstudio connect`. The studio still puts back what it changes outside its part.

There, coding agents reach the studio at `/mcp` without a login, as the page does. They can do what the person can do in the page, except to put a version in the game or to throw one away. Other websites and other computers do not get in.

On a server there is no `/mcp`. A coding agent comes through a computer that somebody connected: it starts `bloodstudio agent` there, which passes on what it says with the key of that computer. The agent can do what the person can do in the page, in
their workspaces and with their role there, except to put a version in the game, to throw one away, to invite people or to change a setting. The key stays in the folder of the program. It is not in the file that the agent reads, and no port is opened on that computer.

With `BUILDS=computer` connected computers also build the games, start them to take pictures, and run their checks. Then nothing of a game runs on the server any more, and the code of a game can do on that computer what its owner can.

## Threats

| Threat | Answer | Test | Open |
| --- | --- | --- | --- |
| Somebody guesses the password | A slow hash (Argon2id), and few tries a minute for each visitor, as the proxy names them | `login.mjs`, `proxy.mjs --image` | nothing |
| Somebody listens on the way | HTTPS from the proxy in front. Cookies go no other way, and a browser that was there once does not try without it again | `proxy.mjs --image` | nothing |
| Somebody finds a backup | Nobody is signed in with it, the password in it is only a slow hash, and no key of a model is in it. It does have the games | `backup.mjs --image` | minor: it is not encrypted, so keep it where nobody else gets at it |
| Somebody else sets up the studio first | Only the link in the log makes the first account, and it works once. Until then there is no other one | `login.mjs` | nothing |
| Somebody sees or changes a project of others | Each request looks up that they belong to its workspace, and what they may do there. What belongs to others is as good as not there | `people.mjs` | nothing |
| An invitation gets into other hands | It is for one address and works once. With GitHub or Google set up, only the owner of the address gets in | `people.mjs` | minor: with passwords, whoever has the link first makes the account, so send it to nobody else. "People" shows who came |
| Somebody says that an address is theirs | GitHub or Google have to have checked it. When these are set up later, the password, the logins and the connected computers from before end with the first login there | `people.mjs`, a test in `server/people.blood` | nothing |
| Somebody gets the key with which GitHub or Google know the studio | Only the process that asks them has it. No helper, no build and no game gets it | `people.mjs` | nothing |
| People in the studio reach folders, the network or the Git login of the server | They open games only from GitHub, GitLab and Codeberg, and Git gets no login for it | `people.mjs` | nothing |
| Somebody gets at the repositories that the studio may see on GitHub | The key of the app is a file that only the studio reads, in no database, log or backup. Each errand gets a login for one repository, which ends within an hour. Only whoever runs the studio can use it, and the app is private to their account | `github.mjs` | minor: with `TRUST_PEOPLE` and no fence, the checks of a game run as the studio itself and could read the key |
| Somebody connects the studio of another person with an app of their own | The answer of GitHub counts once, and only with the secret of a connection that began in the settings | `github.mjs` | nothing |
| Somebody reads files beside the game through the page Source, or what the owner has not kept yet | Files come out of the history of the game, by an exact name, and no link is followed. Only whoever runs the studio sees and keeps what is changed in the folder | `source.mjs`, tests in `runner/source.blood` and `server/studio_tests.blood` | nothing |
| The code of people in the studio reads the data of others | Builds and checks run behind the fence, and what they leave behind goes before the next workspace. Without the fence others can only look and play, unless `TRUST_PEOPLE` says otherwise | `people.mjs`, `fence.mjs --image` | minor: an account that somebody made by `SIGNUP_ALLOW` can only be taken out of workspaces, not closed |
| The code of people in the studio runs on the computer of somebody else (`BUILDS=computer`) | A computer builds only the games in the workspaces that its owner owns, and what they themselves asked for elsewhere, as long as they belong there. In a workspace of others, an editor's work needs the computer of its owner, or their own | `builds.mjs`, a test in `server/builds.blood` | **yes**: nothing keeps a game there from the files of that computer. Whoever may change games in a workspace can run code on the computer of its owner, so let only people do that whom you trust so far |
| Somebody uses up the money or the account of others for helpers | The helpers of the server work only in the workspaces of whoever runs it, and the helper of a connected computer only for whoever connected it | `people.mjs` | nothing |
| Another website uses the login of somebody | Cookies that stay on this site, a token for each change, and only JSON is taken | `login.mjs` | nothing |
| The code of a game reads or changes the studio | The game runs in a closed frame with an origin of its own, and reaches only its own files | `mechanic.mjs` | nothing |
| Names, words and reasons from strangers become code in the page | They are only ever text | `fence.mjs` | nothing |
| A helper changes more than it was asked for | Its copy is compared after each step: files, folders, links, and code that hides in a text. The rest is put back until the owner allows it, and then compared again. A step that cannot be put back makes no version | `fence.mjs`, `fence.mjs --image`, tests in `runner/code_tests.blood` and `runner/git_tests.blood` | nothing |
| A helper reads the secrets of the server, the database or other folders | It runs as a user that cannot | `fence.mjs --image` | nothing |
| A helper sends something out, or looks round in the network of the server | The kernel lets it reach the gate only, and the gate knows few addresses | `fence.mjs --image` | minor: GitHub is one of them, so with a key of its own it could put the game there |
| A helper leads the studio to files outside with links | Its processes stand still while the studio reads, and links are gone by then | `fence.mjs --image` | nothing |
| Somebody gets the key of a connected computer | It opens what a helper and a build ask and say, only for jobs that were given to that computer, and what a coding agent of its owner may do. It opens no page and no setting, and "Take away" in the settings ends it at once | `runner.mjs`, `session-far.mjs` | minor: with it one can read the ideas and lists of games of its owner, open and start games for them, write down ideas, and make versions, which wait for you as all others. With `BUILDS=computer` one can also say that a version passed its checks, and send another newer engine than the one you wanted |
| A coding agent reaches games of others, or gives work to the computer of somebody else | Each tool looks up what the owner of the computer may do with that game. A version is for the computer that asked for it, and only an agent there gets the task | `session-far.mjs`, a test in `server/studio_tests.blood` | nothing |
| Words of others in a shared game lead the coding agent of somebody astray | The guide says that they are about the game only, and Claude Code asks its person before it does something outside of what they allowed | none | minor: no guide is a fence. An agent there can do what its person allows it, so read what it asks |
| A connected computer learns more than it should | It gets the files of one game at one moment, without the history and without other games of the repository | `runner.mjs` | nothing |
| A helper takes all memory, starts programs without end, or fills the disk | All programs of one helper have half of the memory together, or 3 GB when that is more, and 1000 processes at most, and end when 500 MB of the disk are left. When memory gets short all the same, the kernel ends them before the studio | `limits.mjs --image` | minor: on a computer of your own there is no such limit, a helper is a program like any other there |
| A helper goes on when its time is over | All processes of its user end, also hidden ones | `fence.mjs --image`, `stop.mjs` | nothing |
| A helper spends more on its model than it should | Its ticket ends with its time, and opens only what a helper needs | `fence.mjs --image` | minor: the limit of money is the one that you set at the service of the model |
