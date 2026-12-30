# Savepoint verification map

This directory is the maintained source for the user-facing behavior of Savepoint. Read this index, then use the matching feature file.

## Baseline preconditions

- Install Node.js 22 or later and Google Chrome. Put `lsof` and `ps` on `PATH` for the server checks.
- Install the tool once with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --prefix .cursor/skills/verify-savepoint`.
- For a video, also run `.cursor/skills/verify-savepoint/node_modules/.bin/playwright install ffmpeg`. Screenshots do not need it.
- Set `SAVEPOINT_VERIFY_DIR` to an absolute directory outside the repository, such as `/tmp/savepoint-verify-$$`.
- Set `SAVEPOINT_PORT` to a free port. Use `4188` unless that port is taken. Leave port `4177` for a human preview.
- Run `control-savepoint launch`, then `control-savepoint doctor`.
- Start Chrome with `control-savepoint browser start`. The profile is empty on the first start after cleanup. Run `browser open /` before a lobby action. Reduced motion is on unless you pass `--motion`.
- Drive only the server this run started.

The tool is invoked as `node .cursor/skills/verify-savepoint/scripts/control-savepoint.mjs`.

## Driving conventions

- Start every recipe from the baseline unless its preconditions say otherwise.
- Use the accessible name in the recipe. Keep the role, the name, and the flags unchanged.
- Wait for the named result after `open`, `press`, and `click`. The URL those commands print can be early.
- The front shelf game is Clair Obscur: Expedition 33, the first slug in `content/favorites.json`. If that is no longer true, stop and report it. Do not retarget the recipe.
- Write screenshots, snapshots, and video under `artifacts/verify-savepoint/<feature>/`.
- Cleanup removes the scratch directory and leaves that evidence.

## Proof and skip reporting

- Capture the screen you act on and the screen the action produces, not only the last screen.
- UI proof is a viewport screenshot plus an accessibility snapshot.
- A stored value is proved by reading it, reloading, and reading it again.
- Record the feature id and the entry point with the artifacts.
- An unreachable path is a failure. Report the command and the missing precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 and one paragraph. It then uses these four H2 sections, in this order.

1. `Sub-features` lists short ids and one line each.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with control-savepoint` starts with `Preconditions:` and pairs each action with a command and a result.
4. `Gotchas` lists traps that waste or invalidate a run.

## Features

- [Entrance](entrance.md) covers Games, Movies & Series, the unavailable Music choice, arrow keys, and old shelf bookmarks.
- [Game shelf](game-shelf.md) covers the ten cartridges, the index, the current chapter, and the Upcoming tray.
- [Game chapter](game-chapter.md) covers the open chapter, Story notes, the return to the shelf, and the next game.
- [Movies and series](movies.md) covers filters, ticket browsing, a screening, continuing to the next title, and a direct link.
- [Sound](sound.md) covers the corner control, turning sound on and off, and the saved choice.
