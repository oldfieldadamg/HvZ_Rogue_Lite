# Hand-off notes (for a fresh session)

Read this first, then README.md (Versions table and per-version notes) and changelog.js (newest entry on top).

## The game
- Christmas, Vampire Survivors-style rogue-lite based on Humans vs Zombies, for the Club Z13 Nerf club in Detroit.
- Static HTML/JS canvas game, no build step. It must work on phones.
- Repo: https://github.com/oldfieldadamg/HvZ_Rogue_Lite (branch main). Pushing to main is the release; GitHub Pages serves it.
- Live links:
  - `/` regular game
  - `?event` all Classic maps open
  - `?dev` dev panel, sandbox, seed editor, Settings
  - `?board` projector leaderboard
  - `?board&seed=Z13-XXXXXXX` projector with the event QR
  - `?event&seed=Z13-XXXXXXX` event player link
  - `stats.html` run stats
- Current event code: Z13-SD8NSB7 (Rescue/Zena, Supply/BFZ, Hold/Zanta; Survivor, Ninja, Sniper, Engineer; no upgrades).

## Code map
- index.html loads plain global scripts, in this order: config, storage, meta, settings, audio, input, game, ai, stages, vs, bosses, scenarios, run, cutscene, zdtm, sprites, blasters, vsdraw, bossdraw, stagedraw, render, rundraw, menus, changelog, qr, dev, main.
- sw.js `FILES` mirrors that list. Add new files to both.
- config.js holds almost all numbers. main.js has the frame loop and `act(id)` for every button.
- Tests run in Node:
  - `node tests/v10.js` (78)
  - `node tests/v11.js` (56, about 2 min)
  - `node tests/sim.js` (125, about 2.5 min)
  - Known flaky tests (they pass on rerun): "Krampus grabs them", "ally reloads", the rescue bot.
- Browser preview: `.claude/launch.json` config "hvz" (port 8137). `window.__hvz` exposes game, act, begin and others. The service worker caches hard: unregister it and clear caches before testing.

## Release rule (every version)
- Add a `changelog.js` entry on top, bump `CONFIG.version`, and bump `CACHE` in sw.js.
- Add a README Versions row and a version section, and update "Current version" and the "Vxx - WHAT'S NEW" text.
- Commit with `git add -A -- . ':!.claude' ':!docs/v11-playtest'`, and end the message with the Co-Authored-By line.
- Push with `GIT_TERMINAL_PROMPT=0 timeout 90 git push origin main`. A plain push once hung.

## Still open
- **Firebase rule:** in the console, the `scores` .validate caps `sec` at 3600. It must be raised to 1000000 (EVENT.md already shows that). Campaign and V16 Classic points go in `sec`. Not yet confirmed done.
- **QR codes:** the built-in generator (qr.js) has never been scanned on a real phone. Ask the user to confirm.
- **Projector QR without a seed:** offered to show the regular-game QR on plain `?board`; not built.
- **Firebase test records:** two 0-point "Anonymous" records (`scores/-P95v9GAA81LZ89x_OyV`, `runs/-P95v9JqxY0eWRQbX17L`). Delete only on an explicit yes.
- **Deferred:** the conga line snaking and bobbing; Hold the Line cover tuning.
- **Voice line sheet:** https://docs.google.com/spreadsheets/d/1aiCDgOATXuzgtuYMzD1bfVqU7D23faTStJC4XvGgIgg. Import New/Change/Cut rows in a future build.

## Working style
- The user is usage-limited: batch the work, test with the Node suites, do at most one browser check, keep messages short.
- The user often works over Remote Control. Send screenshots and files with SendUserFile.
- Give the links after each release.
