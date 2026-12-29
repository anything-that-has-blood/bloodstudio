# bloodstudio

A studio where people make games and videos together with AI agents, without losing sight of what the agents do.

A project stands in the middle, and its parts stand around it: scenes, mechanics, models, materials, textures and sounds for a game;
script, shots, drawings, voice and music for a video. Each part goes the same way: **say what you want, try versions, put one in.**

Written in [Blood](https://github.com/anomalyco/blood), with [bloodline](https://github.com/anything-that-has-blood/bloodline) as its server,
[bloodbit](https://github.com/anything-that-has-blood/bloodbit) for games and [bloodicons](https://github.com/anything-that-has-blood/bloodicons) for icons.

**It is not ready to use.** [GOAL.md](GOAL.md) says when it is finished, [PLAN.md](PLAN.md) in which order it is built, and
[docs/state.md](docs/state.md) how far it is.

## Work on it

Needs Blood 0.0.25, Clang, Node 22 or newer, and Chromium.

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
docker run -d --name studio --restart unless-stopped --cap-add NET_ADMIN -p 127.0.0.1:8090:8090 -v studio:/app/data -e ORIGIN=https://studio.example.com ghcr.io/anything-that-has-blood/bloodstudio
docker logs studio      # has a link that chooses the password of the owner, once
```

`--cap-add NET_ADMIN` lets the container write rules for its own network, so that helpers reach nothing but their model and GitHub. Without it there are no helpers. [SECURITY.md](SECURITY.md) says what else keeps them in.

| Setting | What it does |
| --- | --- |
| `ORIGIN` | The address that people open |
| `NAME`, `CONTACT`, `BRAND` | Another name, whom people ask, and a folder with another logo and colours |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | The model of the helpers. No helper ever sees the key |
| `HELPER_HOSTS` | More addresses that helpers may reach, with commas between them |

Put the program of the helper, such as `claude`, into `bin` in the data folder.

## Release it

People get one program for each system, with the page in it. It needs no Node and no sources. Building games with it needs Blood and Clang.

1. Raise `VERSION` in `cli/main.blood`, commit, and push the tag `v` and that version. GitHub builds and tries the Linux programs and makes a draft.
2. On a Mac: `sh tools/publish.sh`. It adds the macOS programs, the installer and the checksums, and publishes the draft.

`sh tools/release.sh` makes the programs of this computer in `dist/`, and `sh tools/try/one.sh dist/NAME` tries one alone in an empty home.

MIT, see [LICENSE](LICENSE).
