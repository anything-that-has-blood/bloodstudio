# bloodstudio

A studio where people make games and videos together with AI agents, without losing sight of what the agents do.

A project stands in the middle, and its parts stand around it: scenes, mechanics, models, materials, textures and sounds for a game;
script, shots, drawings, voice and music for a video. Each part goes the same way: **say what you want, try versions, put one in.**

Written in [Blood](https://github.com/anomalyco/blood), with [bloodline](https://github.com/anything-that-has-blood/bloodline) as its server,
[bloodbit](https://github.com/anything-that-has-blood/bloodbit) for games and [bloodicons](https://github.com/anything-that-has-blood/bloodicons) for icons.

**This is an early version, for people who know a terminal.** It makes games; videos come later. [GOAL.md](GOAL.md) says when it is finished, [PLAN.md](PLAN.md) in which order it is built, and
[docs/state.md](docs/state.md) how far it is.

## Try it on your own computer

1. Install Blood 0.0.30, Clang, Git and Chrome. Each game is built and shown with them.
2. For changes in your own words, install [Claude Code](https://code.claude.com/docs/en/setup) or [Codex](https://developers.openai.com/codex/cli), start it once in a terminal and sign in. Without it you can still look, play, move sliders and compare.
3. Install the studio with `curl -fsSL https://github.com/anything-that-has-blood/bloodstudio/releases/latest/download/install.sh | sh`. The same line updates it. It runs on macOS and Linux, on Windows in WSL.
4. Start it with `bloodstudio local`, and open http://localhost:8090.
5. Start a new game, or open one that is made with bloodbit and lies in a Git repository. The first time it is built takes a minute or two, later ones a few seconds.
6. Pick a part, say what should be different, and look at the version that you get. Your game stays as it is until you press "Put it in the game", and "History" takes you back.
7. Or press "Start in Claude Code": it opens in a terminal with your wish in its field. Talk with it there, and watch here how each part changes. What goes into the game is still your choice.
8. Does something of your game not stand on the overview, such as how one shoots? Press "Find more parts". A helper looks for it and makes it visible alone.

The studio works as long as the terminal in which you started it is open. Your projects are in the folder that it names there, and `--data FOLDER` chooses another one.

## Work on it

Needs Blood 0.0.30, Clang, Node 22 or newer, and Chromium.

```sh
sh tools/check.sh                # everything that has to hold before a push
sh tools/build.sh                # bin/bloodstudio and web/dist
bin/bloodstudio local            # then open http://localhost:8090
```

The first screen lists the games in your home folder and beside the folder in which you started the studio. `LOOK_IN=/one:/another` names other places. A game may be one folder of a larger repository: open that folder, or its address on GitHub.

A game says which version of Blood it needs. The studio loads that version when it is missing, into `~/.blood/toolchains` or, on a server, into its data folder.

The graphics card takes the small pictures of the parts when Chrome can use it, and otherwise the processor. `CARD=off` always uses the processor.

## Run it on a server

```sh
docker run -d --name studio --restart unless-stopped --cap-add NET_ADMIN -p 127.0.0.1:8090:8090 -v studio:/app/data -e ORIGIN=https://studio.example.com -e PROXY=forwarded ghcr.io/anything-that-has-blood/bloodstudio
docker logs studio      # has a link that makes the first account, which is yours
```

The same log says when each build, check and helper began and ended, where, and why one failed. A connected computer says it in its terminal.

`--cap-add NET_ADMIN` lets the container write rules for its own network, so that helpers reach nothing but their model and GitHub. Without it there are no helpers, and people whom you invite can only look and play. [SECURITY.md](SECURITY.md) says what else keeps them in.

| Setting | What it does |
| --- | --- |
| `ORIGIN` | The address that people open |
| `PROXY` | `forwarded` or `cloudflare`: what is in front of it. See below |
| `NAME`, `CONTACT`, `BRAND` | Another name, whom people ask, and a folder with another logo and colours |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | The model of the helpers. No helper ever sees the key |
| `FAST` | `off`: each game is built only once. That is less work, and the games start slower |
| `BUILDS` | `server` or `computer`: where games are built and checked. Without it `server`. See [below](#let-your-own-computer-do-the-work) |
| `HELPER_HOSTS` | More addresses that helpers may reach, with commas between them |
| `GITHUB_ID`, `GITHUB_SECRET` | People log in with GitHub instead of a password. See below |
| `GOOGLE_ID`, `GOOGLE_SECRET` | The same with Google |
| `SIGNUP_ALLOW` | Who may make an account without an invitation: addresses, `@example.com` when people log in with GitHub or Google, or `*` for everybody. Without it nobody |
| `TRUST_PEOPLE` | `1` lets others change games although the container has no `NET_ADMIN`. What they bring then reaches all data of the studio |

Put the program of the helper, such as `claude`, into `bin` in the data folder.

### At an address of its own

Put a proxy with HTTPS in front of it. With [Caddy](https://caddyserver.com) on the same computer these lines in the `Caddyfile` are all, and it gets the certificate by itself:

```
studio.example.com {
	reverse_proxy 127.0.0.1:8090
}
```

Start the studio with `-e ORIGIN=https://studio.example.com -e PROXY=forwarded`. `PROXY=forwarded` counts tries to log in for each visitor, from what the proxy says about them, and `PROXY=cloudflare` does it behind Cloudflare. Use neither without a proxy: a visitor could then say anything. Keep the port on `127.0.0.1`, so that nobody goes around the proxy.

### Who may come in

The link in the log makes the first account. It belongs to whoever runs the studio, and has all projects that were there before. Everybody else needs an invitation: "People" makes a
link for one address, and you send it, since the studio sends no mail.

Projects belong to a workspace, and everybody in it has the same ones. A viewer looks, plays and writes down ideas, an editor also opens and changes games, and an admin also invites
people. You can have several workspaces, and nobody sees those they are not in. Whoever is on the list `SIGNUP_ALLOW` gets a workspace of their own, too.

The folders and the Git login of the server work only for the first account, and its helpers only in the workspaces of that account. The helper of a connected computer works only for whoever connected it.

Without more settings each account has a password. `docker exec --user app studio ./bloodstudio login NAME@EXAMPLE.COM` gives a link that lets somebody in again who forgot it.

To log in with GitHub, [make an OAuth app there](https://github.com/settings/applications/new) with the callback address `https://studio.example.com/with/github`, and start the studio with
its two values as `GITHUB_ID` and `GITHUB_SECRET`. For Google it is an OAuth client for a web application, with `/with/google`. From then on no password counts, and an account belongs to
whoever has its address there.

### Private games

On your own computer the studio opens an address on GitHub with the login that Git has there: `gh auth login` is enough. On a server, whoever runs it presses "Connect GitHub" in the settings. GitHub then asks two things: whether to make an app for this studio, and which repositories it may see. After that:

- "Open a game" lists these repositories. When one holds several games, it asks which.
- What others push comes in when somebody opens the game or begins something, and again before a version goes into it. When you have changes too, the studio brings both together and runs the checks of the game, and sends nothing. When that does not work, the page says why.
- What you make stays in the studio until you press "Send to GitHub". It goes to the branch from which the game came, and never overwrites anything. When both sides changed the same place, or the branch is protected, it goes to a branch `studio/...` beside it, and the studio gives you the link to compare the two.

Only whoever runs the studio can use the connection, and only in their own workspaces. The key of the app lies in the data folder, where helpers cannot look, and in no backup: after a restore on another server, connect GitHub again. "Disconnect" forgets the key, and [your apps](https://github.com/settings/apps) at GitHub is where you delete the app itself. It belongs to your account and sees the repositories of that account, not those of an organization.

Without the app, or for GitLab and Codeberg, a server uses the login that Git has in its container, such as a token in `git config --global credential.helper store`. To send, that token needs the right to write.

### Let your own computer do the work

The helper of a studio on a server can run on your computer, with the account of Claude Code or Codex that is signed in there. Install the program there, choose "Connect a computer" in the settings of the studio, and run the command that it shows:

```sh
bloodstudio connect https://studio.example.com CODE
```

The code works once. Later `bloodstudio connect https://studio.example.com` is enough. While it runs, "Start in Claude Code" is in the pages of that studio as well: press it in a browser on that computer. The computer gets the files of a game and not its history, and the studio puts what comes back into the game only when you say so.

A small server is slow at building games. With `-e BUILDS=computer` it leaves that to the connected computers as well: they build the games, take the pictures, run the checks before a version goes into a game, and try a newer engine. The server keeps the games with their history, talks to GitHub, and builds nothing, also when no computer is there. Then the work waits, the page says so, and it goes on when a computer is back. Helpers run only on connected computers, too.

- Your computer does this for all games in the workspaces that you own, with what others change there, and for what you ask for in other workspaces. Whoever works in a workspace of somebody else needs that person's computer to be on, or one of their own.
- A game is a program, and on your computer nothing keeps it from your files. Give the right to change games in your workspaces only to people whose programs you would start yourself.
- That computer needs Blood, Clang and Chrome, and the program in the same version as the server.

With a certificate of your own, such as one that Caddy signs itself, that computer and its Chrome have to trust it first. The program says so when one of them does not.

### How much room it needs

A project takes about 1.5 GB for its copies and what is built from them, and each step of a helper 12 MB for a day. The studio clears by itself what nobody needs: copies that nobody used for two weeks, old steps, and all but the game of a project that you take off the list. Below 4 GB of free disk each page says so, and below 1 GB nothing new begins.

### Back it up, and update

```sh
docker exec --user app studio ./bloodstudio backup - > studio.tar.gz    # also while it works
docker run -i --rm -v new-studio:/app/data ghcr.io/anything-that-has-blood/bloodstudio /app/start.sh restore - < studio.tar.gz
```

A backup has all projects, versions and pictures, and each game with its whole history. Changes in the folder of a game that are not in its history yet are not in it, and the command says so. Nobody is signed in with it, but the accounts of that time open the restored studio, so keep it safe. It only goes into a place where no studio is yet. On your own computer: `bloodstudio backup FILE.tar.gz` and `bloodstudio restore FILE.tar.gz --data FOLDER`.

To update, make a backup, pull the newer image, remove the container and start a new one with the same volume. When the database needs other tables, the studio first copies it to `backups` in the data folder. An older image does not touch data of a newer one: it says so and stops.

## Release it

People get one program for each system, with the page in it. It needs no Node and no sources. Building games with it needs Blood and Clang.

1. Raise `VERSION` in `cli/main.blood`, commit, and push the tag `v` and that version. GitHub builds and tries the Linux programs and makes a draft.
2. On a Mac: `sh tools/publish.sh`. It adds the macOS programs, the installer and the checksums, and publishes the draft.

`sh tools/release.sh` makes the programs of this computer in `dist/`, and `sh tools/try/one.sh dist/NAME` tries one alone in an empty home.

MIT, see [LICENSE](LICENSE).
