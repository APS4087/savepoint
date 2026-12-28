---
name: verify-savepoint
description: Drive Savepoint, the local games and movies archive, in Chrome. Use to launch a private preview, check that this run owns it, and prove a user path with screenshots.
---

# Verify Savepoint

Savepoint is a local archive of games and movies. `npm run dev` builds the pages and serves them. This skill starts a private copy, drives the pages in Chrome, and saves proof. The tool is `control-savepoint`.

Read [features/README.md](features/README.md) before a journey, then follow that feature file.

## Launch

Node.js 22 or later and Google Chrome are required. Put `lsof` and `ps` on `PATH` for the server checks. From the repository root, install the tool once.

```
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --prefix .cursor/skills/verify-savepoint
.cursor/skills/verify-savepoint/node_modules/.bin/playwright install ffmpeg
```

The tool uses the system Chrome. It does not download a browser. `playwright install ffmpeg` is only for `--video`. Screenshots work without it.

Give the run its own scratch directory and port. A human preview uses port 4177. Leave that port alone.

```
export SAVEPOINT_VERIFY_DIR=/tmp/savepoint-verify-$$
export SAVEPOINT_PORT=4188
node .cursor/skills/verify-savepoint/scripts/control-savepoint.mjs launch
```

Launch runs `npm run dev` with `PORT` set to `SAVEPOINT_PORT`. The server is ready when the log prints `Savepoint is ready at http://127.0.0.1:4188/` and the entrance title starts with `Savepoint`. There is no database and no login. The archive is the committed content.

A second launch in the same scratch directory reuses a healthy server on the same port. A different port needs cleanup first. If the port belongs to a process this run did not start, launch stops and names that pid.

## Doctor

Run doctor before the first click, and again after a failed command.

```
node .cursor/skills/verify-savepoint/scripts/control-savepoint.mjs doctor
```

Doctor exits 0 only when all of these are true.

- The recorded server process is running.
- That process owns the listening port.
- `GET /` returns the entrance, the title starts with `Savepoint`, and the page contains the Collections group.
- The server log contains the ready line for this URL.

Doctor also prints `browser up` or `browser down`. A down browser is not a failure. Start Chrome before a click. Do not drive a server that fails doctor.

## Drive

Start Chrome after doctor passes. The profile lives in `$SAVEPOINT_VERIFY_DIR/profile`. It is empty on the first start after cleanup. `browser stop` keeps it, including the saved Sound choice. Chrome starts at `about:blank`, so run `browser open /` to reach the lobby. Reduced motion is on, so the shelf boot and the ticket deal are skipped. Pass `--motion` to keep those intros. A second start with a different motion or video setting fails until `browser stop`.

```
node .cursor/skills/verify-savepoint/scripts/control-savepoint.mjs browser start --video artifacts/verify-savepoint/game-shelf
```

Run every command from the repository root. Names are exact accessible names.

- `browser open <path>` loads a path on this server, such as `/games/` or `/movies/?show=series#watch-dark`.
- `browser click --role <role> --name <name>` clicks the one visible control with that name.
- `browser press --key <key>` sends one key, such as `ArrowRight`, `Enter`, or `Escape`.
- `browser wait --role <role> --name <name>` or `browser wait --text <text>` waits until one match is visible.
- `browser text`, `browser attr --attr <attribute>`, `browser url`, `browser focus`, and `browser storage --key <key>` print the current value.
- `browser scroll` uses the same `--role` and `--name`, or `--text`, and scrolls that match into view.
- `browser screenshot --path <file>` saves a viewport PNG. `browser snapshot --path <file>` saves the accessibility tree.

`open` and `press` can print a URL from before a redirect finishes. A shelf click can change the URL before the new view is visible. Wait for the control named in the feature file.

Controls that journeys use:

- Entrance links `Games` and `Movies & Series`. Music is the text `Soon`, not a link.
- Shelf link `Open Clair Obscur: Expedition 33 chapter`, buttons `Next cartridge` and `Previous cartridge`, links `Open game index` and `Open Upcoming tray`.
- Chapter heading `Clair Obscur: Expedition 33`, link `Shelf`, link `Next game Grand Theft Auto VI`.
- Ticket button `Open Interstellar, Movie`, filter buttons `All`, `Movies`, and `Series`, button `Tickets`.
- Button `Sound`.

Do not edit `content/`, `captures/`, `public/`, or `src/` during a drive. The server rebuilds when those files change.

## Evidence

Write proof under `artifacts/verify-savepoint/<feature>/`. That directory is gitignored. Cleanup does not delete it.

For a UI journey, save a screenshot of the screen you act on and a screenshot of the screen that action produces. Save an accessibility snapshot of the result. Put the feature id in the path. `browser start --video <directory>` records the same journey. `browser stop` or cleanup finishes the `.webm` in that directory.

Read side effects back through the product. Sound stores `savepoint.sound` in `localStorage`. Read it with `browser storage`, reload, and read it again. Do not write `localStorage` yourself.

There is no test-only endpoint and no mock. The pages and files are the archive.

## Cleanup

```
node .cursor/skills/verify-savepoint/scripts/control-savepoint.mjs cleanup
```

Cleanup closes Chrome, finishes a video, stops the recorded server process group, and deletes the scratch directory. It does not kill a process it did not start. It does not delete `artifacts/verify-savepoint/`. Run it after a failed attempt. Running it again prints `clean`.

## Helpers

The executable is `.cursor/skills/verify-savepoint/scripts/control-savepoint.mjs`. Invoke it with `node` from the repository root.

```
node .cursor/skills/verify-savepoint/scripts/control-savepoint.mjs --help
```

`browser start` prints the install command when Playwright is missing.

Keep this map honest with `/maintain-verification-skill`.
