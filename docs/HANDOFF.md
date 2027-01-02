# Hand-off notes (for a fresh session)

Read this first, then README.md (Versions table and per-version notes) and changelog.js (newest entry on top).

## The game
- Vampire Survivors-style rogue-lite based on Humans vs Zombies, with a Christmas and a normal theme (V19), for the Club Z13 Nerf club in Detroit.
- Static HTML/JS canvas game, no build step. It must work on phones.
- Repo: https://github.com/oldfieldadamg/HvZ_Rogue_Lite (branch main). Pushing to main is the release; GitHub Pages serves it.
- Live links:
  - `/` regular game
  - `?event` all Classic maps open
  - `?dev` dev panel, sandbox, seed editor (V19: also SETTINGS > Dev menu in every version)
  - `?3d` the 3D version (V19: also SETTINGS > 3D graphics)
  - `?board` projector leaderboard
  - `?board&seed=Z13-XXXXXXX` projector with the event QR
  - `?event&seed=Z13-XXXXXXX` event player link
  - `stats.html` run stats
- Current event code: Z13-SD8NSB7 (Rescue/Zena, Supply/BFZ, Hold/Zanta; Survivor, Ninja, Sniper, Engineer; no upgrades).

## Code map
- index.html loads plain global scripts, in this order: config, theme, storage, meta, settings, audio, input, game, ai, stages, vs, bosses, scenarios, run, cutscene, zdtm, sprites, blasters, themedraw, vsdraw, bossdraw, stagedraw, render, rundraw, menus, changelog, qr, dev, options, main.
- **Campaign (V29):** `campaign.html` = the same scripts plus `campaign/` (campus-data, campus, names, mod = Mission 1 and the squads, escort = Mission 2, stars = stars and cards (saved under `hvz-campaign-v1`), start = glue, app + slides + hall + cast = screens and briefings). `CONFIG` is changed there freely, because the page is never the normal game. Campaign code in shared files is guarded by `g.invite`, `st.id === 'campus'` or `typeof CAMPUS`. `window.CAMPUS_HOLD` stops the game under the screens (also under the start screen of index.html). No school names and no real building names anywhere.
- **Campaign, missions 0, 3, 4 and 5 (V30):** `campaign/jobs.js` = what they share, `night` (0, hold three lines, meant to be lost), `power` (3, three generators), `rescue` (4, three interns), `final` (5, driver, run, hold the bus), `decks` = what is said in their briefings, `slides2` = their slides. A mission module is made with `Jobs.make({...})` and registered in `Invite.missions`. The core trims zombies above the fixed count: `Jobs.add` marks its zombies `debug` so they stay.
- **Themes (V19):** `config.js`/`stages.js` hold the Christmas values. `Theme.set(on, save)` (theme.js) overlays the normal ones or restores them, then resets cached art (`Sprites.reset`, `resetGroundArt`, `resetIcons`, `World3D.retheme`, `Music.retheme`). Drawing code asks `Theme.xmas`; `snowInk(a)` is invisible in normal mode. Anything new needs a look in both themes.
- **Weather (V20):** `g.wx` (weather.js). `wx.light` 0 = day, 1 = night: anything that glows must respect `wxNight(g)`. `e.wxUp` = height of someone riding a tornado, `e.wxSafe` = protected until that game time. Tests without weather.js still run (guards in game.js).
- **Saved runs (V23):** `resume.js` writes all of `g` and `Run.s` to localStorage. New fields in `g` are saved by themselves, but keep `g` plain data: no functions or class objects in it. Keep run state in `g` or `Run.s`, not in module variables. `tests/v23.js` plays a saved copy and the original with the same dice and compares them.
- **Models (V21):** see "The 3D version". `z.sk` (0 to 2) picks a basic zombie's look, `h.look`/`h.char` a human's.
- **Dev menu rule (V19):** every new feature gets a button on the dev menu's NEW tab (dev.js `buttons`).
- sw.js `FILES` mirrors that list. Add new files to both.
- config.js holds almost all numbers. main.js has the frame loop and `act(id)` for every button.
- Tests run in Node. **All of them at once, split across CPU cores: `node tests/all.js`** (about 2 min; `node tests/all.js v10` runs one suite, about 40 s):
  - `node tests/v10.js` (92)
  - `node tests/stars.js` (the campaign's stars and cards)
  - `node tests/missions.js` (missions 0, 3, 4, 5); `node tests/campbots.js <mission> <level> <games> [human|zombie|hang] [yes]` = robot players for the balance, not part of all.js
  - `node tests/v11.js` (56, about 2 min)
  - `node tests/sim.js` (125, about 2.5 min)
  - `node tests/v20.js` (weather and day/night)
  - `node tests/v19.js` (its ZTDM Boomer check is random and fails now and then, in V19 too).
  - v19.js covers (19: themes, Terra-Scout, Scavenger, lipo fire, ZTDM Boomer)
  - Known flaky tests (they pass on rerun): "Krampus grabs them", "ally reloads", the rescue bot, "FORM VOLTRON pulls the squad" (1 in 40 on V16 too), "The Demon's tag possesses" (seen once in 300+).
- Browser preview: `.claude/launch.json` config "hvz" (port 8137). `window.__hvz` exposes game, act, begin and others. Since V22 a localhost copy runs without the service worker; add `?sw` to test it. A test copy never writes online saves.

## Release rule (every version)
- Add a `changelog.js` entry on top, bump `CONFIG.version`, and bump `VERSION` (the same version) and `CACHE` in sw.js. If they differ, phones refuse the update (`tests/v22.js` checks it).
- Add a README Versions row and a version section, and update "Current version" and the "Vxx - WHAT'S NEW" text.
- Commit with `git add -A -- . ':!.claude' ':!docs/v11-playtest'`, and end the message with the Co-Authored-By line.
- Push with `GIT_TERMINAL_PROMPT=0 timeout 90 git push origin main`. A plain push once hung.

## Still open
- **Classic (V33):** `CONFIG.classic` holds all of the harder Classic, `on: 0` switches it off. Tuned with robot players (`tests/classicbots.js`): a good one wins about a third to half of its runs, a weak one none.
- **To reassess in a future version (user, 2026-12-31):** Classic mode, and the ZTDM match that opens Z13 Run. Both stay for now.
- **V31 open points:** nobody has played the new level-up pace (`xp.levelNeeded`, `perPick`); robots only. Jams are off when it is dry (`Weather.jam`), so nothing jams in the campaign, and the `jam` numbers of armory parts do nothing there.
- **V29 open points:** the campaign was never tried on a real phone. Stars and cards (V30, `campaign/stars.js`): one card per star, no level-ups in missions; all numbers are first guesses, nobody has played them. Changes from the user's play notes of 2026-12-29: live balancing is on (`RULES.live` in `campaign/mod.js`; it can also send up to `C.late` extra zombies when a mission is too easy); missions are played in order, once each per weekend, and the last one deals no cards (`Weekend.next()`, `complete()`, `total()`; the Test menu may still pick any mission); BASE sits on the left, away from the trick button, and a second tap cancels it; one short line instead of the squad list (tap it for the squads), fewer names and radio lines; `campaign/radio.js` has six more songs and a mood per mission. A copy of the campaign page needs `assets/music/`, or only the synthesized songs play. Known gap: leaving a mission before it ends lets you start it again. Fixed only in the campaign, still in the normal game: squad-mates bunch up behind you when they catch up, and swap bodies in 3D now and then (`allyId`).
- **Missions 0, 3, 4, 5 open points:** all numbers were set with robots (4 games a setting), nobody has played them. The last stand (`final.js`): above `lv.top` people the squads reload slower, more zombies come and the engine takes longer; robots end with 2 to 5 left on medium, 0 to 3 on hard, 5 to 10 on easy. Slides that come back every mission take their line from `pick(...)` in `slides.js`, one per mission.
- **Armory and firing range (live since V31):** `armory/*.js` with `lib/three-armory.min.js` (a fuller three.js, global `THREEA`; `lib/three.min.js` is trimmed). `data.js` holds every blaster, part, class and challenge, `profile.js` keeps the weekend and unlocks in the player's profile, `campaign.js` puts the loadout into the missions; tests in `tests/armory.js`. On any host but the public site everything is unlocked and online saves are never written (`LIVE` in `profile.js`). Real blaster and maker names are used: the user released V31 with them and may still change them. Never run on a real phone; sounds were not checked by ear. After the user's play notes of 2026-12-31: text players read says blaster, never gun, pistol or weapon (`tests/armory.js` checks it); every blaster hangs on the wall at an HvZ legal speed (`ARMORY.CAP`, 120 feet a second on average), `box` is its speed out of the box, `chrono` marks the few that Out of Darts measured at exactly that speed, all others are estimates; a part that pushes a blaster over the cap works at the range and is left out in missions (`ARMORY.hvz`). The range has a chronograph (a course, a screen in the lane, a log of all blasters in `hvz-range-v1`), no jams, gyro aiming for phones (`turned()` in `range.js`: only tested with made-up `deviceorientation` events), gliding discs for the two Vortex blasters, and one-dart blasters that are loaded, then primed. Packs hang on the back and their hose or belt is laid anew every frame (`ARMORY.feed`). Models are drawn from photos, magazines to their real size (1.3 cm a dart).
- **Test missions (6 to 10, live since V31, not part of the weekend):** `campaign/deer.js`, `kevin.js`, `raid.js`, `float.js`, `seat.js` (built on `final.js`), briefings in `decks3.js` and `slides3.js`, tests in `tests/twists.js`. Their shared mechanics (the napkin that names the squad the horde goes for, a nemesis in a party hat, one test mission changing another) are in `campaign/twists.js` and only run for missions that go through `Twists.wrap`. They have a list of their own on the campus screen, can be replayed from either side, write to `hvz-campaign-test-v1` and never to the weekend save. To take them out of a release: remove the `#lists` switch and `#tests` in `campaign.html`. All numbers come from robots: nobody has played them.
- **PIN per name (V24):** built, but only active once the user has published the rules from EVENT.md (live check on 2026-12-22: `claimed/x.json` answers 401 = not published). `Meta.pinState` 'old' means not published. `tests/v24.js` runs the exact rules text from EVENT.md in a small imitation of Firebase; it has not run against the real one.
- **V28 open points:** the new 3D light costs about 20 to 30% more graphics work than V27 (measured on a PC, not on a phone); quality steps lower it by themselves. The eight tracks were chosen by their descriptions: the user may still drop some (delete the line in `Music.TRACKS`, the file and the README credit). `tests/v10.js` "as one line, without jumping" (conga) fails once in a while by chance, in V27 too.
- **V27 open points:** boss health was set with a robot that stands still and shoots; real fights with a squad and upgrades will be shorter. The green lines in the iPhone margin (3D) were never reproduced: `beginFrame` now repaints the margins every frame and turning rings are only drawn on screen. Bug reports need the `bugs` rule in Firebase (EVENT.md 2.3). The Foam Sword ladder and better builds moved to V29.
- **V26 open points:** the stage targets (stage 2: 2 in 3 pass, most runs end in stage 3, 1 in 9 completed runs won) need real players; robots only show the direction. V27 = stages 3 and 4. Pinned: one-tap start, chests and power-ups that float, spin and glow.
- **V25 open points:** controllers were only tested with a pretend pad (`tests/v25.js`), never a real one. 3D not yet tried on a real phone since the one-mesh characters.
- **Scores can still be faked:** nothing ties a score to a PIN. Matters for events with prizes.
- **The old shared nameless save** (`saves/anonymous`, 282 Brains) is still on the server but no longer read or written by V22. Delete only on an explicit yes.
- **V21 on phones:** the new models cost about 2 to 3 ms more a frame with 150 zombies on this PC and more draw calls. Nobody has tried it on a phone yet.
- **Firebase `bugs` rule (V19):** the user has to paste the rules from EVENT.md. Until then bug reports wait on players' phones.
- **3D music (V19):** never reproduced on this PC. The fix (music clock also driven by the frame loop) is the likely cause; needs a phone to confirm.
- **Firebase rule:** in the console, the `scores` .validate caps `sec` at 3600. It must be raised to 1000000 (EVENT.md already shows that). Campaign and V16 Classic points go in `sec`. Not yet confirmed done.
- **QR codes:** the built-in generator (qr.js) has never been scanned on a real phone. Ask the user to confirm.
- **Firebase test records:** two 0-point "Anonymous" records (`scores/-P95v9GAA81LZ89x_OyV`, `runs/-P95v9JqxY0eWRQbX17L`). Delete only on an explicit yes.
- **Wave zombies are uncapped (user's call, changes difficulty):** mission and boss waves skip the population limit and keep respawning, so Hold the Line can pass 120 zombies and Signal Fires 175. V17 made that much cheaper, but did not cap it.
- **Slowdown not yet confirmed on a real phone.** V17 numbers are from Node and a desktop browser.
- **Voice line sheet:** https://docs.google.com/spreadsheets/d/1aiCDgOATXuzgtuYMzD1bfVqU7D23faTStJC4XvGgIgg. Import New/Change/Cut rows in a future build.

## Efficient iteration (save tokens, still test properly)

**Prompt to paste at the start of each version:**
> Read docs/HANDOFF.md. Here is my V__ list: ... Work efficiently. Grep for the exact spot, read only those lines (no whole files), and batch the edits into one scripted patch per area. Test in tiers (below). Do at most one browser check, and only for visual changes. Skip screenshots unless I ask. Keep updates to one line. Then do the release steps, push, and give me the links.

**How to code it**
- **Find, don't read.** Grep for the function or string, then read about 10–20 lines around it. Whole-file reads of game.js or render.js are the biggest token cost.
- **Batch edits.** One Python patch per file area, with an exact-match assert on each replacement (see git history for the pattern). Then `node --check file.js`.
- **Tune numbers in config.js.** Most balance changes need no logic changes.
- **Ask only when blocked.** Pick sensible defaults and note them in the reply.

**Test tiers**
1. **Every change (seconds):** `node --check` on each edited file, plus `node tests/v10.js` (about 10 s).
2. **Only if the area changed:**
   - `node tests/sim.js` (about 2.5 min): combat, zombies, bosses, KrampuZ, allies, upgrades, classic flow.
   - `node tests/v11.js` (about 2 min): campaign stages, missions (scenarios.js), ZTDM, sweeps, rage quit or continue.
   - Run them in the background (or in parallel) while doing other work.
3. **Release (once per version):** all three suites (`node tests/all.js`). A known-flaky failure gets one rerun, not an investigation.
4. **One browser check, only for UI or layout changes:**
   - Start preview "hvz", then drive it with `window.__hvz.act(...)` in a single javascript_tool call that returns a JSON summary.
   - Take a screenshot only if the layout itself is what changed.
5. **New features get a test.** Add a few `check(...)` lines to the matching suite, so later versions catch regressions for free.

**Session hygiene**
- Start a fresh session every version or two. Long sessions re-read their whole history on every reply, and that cost dominates.
- Before ending a session, update this file's "Still open" list.
- Quick questions ("links") belong in a short session, not a long one.

## Working style
- The user is usage-limited: batch the work, test with the Node suites, do at most one browser check, keep messages short.
- The user often works over Remote Control. Send screenshots and files with SendUserFile.
- Give the links after each release.

## The 3D version (`?3d`, live since V18)
- `/?3d` shows every map and mode in three.js. The plain link is the 2D game and loads nothing 3D. Combine freely: `?dev&3d`, `?event&3d`.
- Files: `world3d.js` (camera, light, people, bosses, missions, effects, quality steps), `world3d-env.js` (the 11 maps and what is around them), `world3d-guns.js` (blaster models), `world3d-models.js` (V21 characters, generated), `lib/three.min.js` (three.js 0.188, bundled with esbuild from just the parts used; MIT, licence beside it). main.js loads them in that order only with `?3d`.
- The 3D view only READS the game object. New map: add a `THEME` and obstacle kinds in world3d-env.js. New character or boss: add its look to `art/chibi.py` and `art/export-models.py`, run `bash art/export-models.sh`, and give a boss a `BOSSSIZE` in world3d.js. `person(id, ...)` draws any model by its id; `chr(id, part)` makes the instanced pool the first time it is needed. New mission: `missions()` and the label block in world3d.js.
- Hooks in the 2D code: `UI.p3` in `worldToScreen`/`drawLabels` (bossdraw.js), mouse aim and the draw call (main.js), chest arrows (vsdraw.js), `crumbleTemps` (rundraw.js: barricades age in the draw code, so both views call it), `Sprites.look`, `BLASTERS.map`.
- WebGL missing or lost: it falls back to 2D, and comes back to 3D if the phone restores WebGL.
- Checked in the desktop app's browser at 1280x720, 812x375 and 375x812: all 11 maps, 6 missions, all bosses, the campaign start to finish. About 2-3 ms a frame with 100 zombies on this PC. **Not yet tried on a real phone.**
- Browser-pane trap: `localhost:8137` kept running old files even after a forced refetch. Use a server that sends `Cache-Control: no-store`, on another port.

## Rolling back
- **Back to V32:** `git revert --no-edit -m 1 <the V33 merge>` (V32 is commit `512367b`), then `VERSION`, `CONFIG.version` and a NEW `CACHE` name as below. V33 adds `play`, `seen`, `crawl`, `crawlBuilds` and `kept` to the profiles.
- **Back to V31:** take `world3d-fx.js` out of the list in `main.js` and out of `FILES3D` in `sw.js`, then `VERSION`, `CONFIG.version` and a NEW `CACHE` name as below. Only the 3D look changed in V32.
- **Back to V30:** `git revert --no-edit -m 1 <the V31 merge>` (V30 is commit `ef00dc3`), then `VERSION`, `CONFIG.version` and a NEW `CACHE` name as below. V31 adds `campaign` to the profiles and `hvz-armory-v1`, `hvz-campaign-who`, `hvz-range-v1` and `hvz-campaign-test-v1` to the device: V30 ignores all of them and keeps the weekend of whoever played last.
- **Back to V27:** revert `v27..HEAD` as below. No rules or save format changed in V28. Only the look: remove `world3d-mood.js` from `main.js` and `sw.js` is NOT enough, `world3d-env.js` uses it. Only the music: empty `Music.TRACKS`.
- **Back to V26:** revert `v26..HEAD` as below. No save format changed in V27; scores and stats can carry `dev: true`.
- **Back to V25:** revert `v25..HEAD` as below. No rules or save format changed in V26. To undo only a part, change its numbers in `config.js` (`zdtm`, `story.stages[1]`, `scenarios.rescue`) or `JOY_R`, `SPRINT_ON`, `SPRINT_OFF` in `input.js`.
- **Back to V24:** revert `v24..HEAD` as below. No rules or save format changed in V25.
- **Back to V23 completely:** revert `v23..HEAD` as below. If the V24 rules are already published, V23 cannot save online (progress stays on the device), so put the old `saves` rule back too: `"$name": { ".read": true, ".write": true }`.
- **Back to V22 completely:** `git revert --no-edit v22..HEAD`, keep `VERSION` in sw.js equal to `CONFIG.version`, set `CACHE` to a NEW name, push.
- **From V22 on, any rollback:** `VERSION` in sw.js must equal the `CONFIG.version` you end up with (sw.js older than V22 has no `VERSION`), and `CACHE` must be a new name.
- **Back to V21 completely:** `git revert --no-edit v21..HEAD`, set `CACHE` in sw.js to a NEW name, push. V21 is the tag `v21`.
- **Back to V20 completely:** `git revert --no-edit v20..HEAD`, set `CACHE` in sw.js to a NEW name, push. V20 is the tag `v20`.
- **Players:** SETTINGS > 3D graphics OFF. The plain link starts in 2D until someone turns 3D on.
- **Switch 3D off for everyone:** make `Options.want3d()` (options.js) return false, bump `CACHE` in sw.js, push.
- **Back to V18 completely:** `git revert --no-edit v18..HEAD`, set `CACHE` in sw.js to a NEW name, push. V18 is the tag `v18`.
- **Back to V17 completely:** `git revert --no-edit v17..HEAD`, then set `CACHE` in sw.js to a NEW name (phones only refresh on a new name) and push. V17 is the tag `v17`; the 3D work is also on the branch `3d-version`.

## Graphics effects (V32)
- `world3d-fx.js` holds nine effects for the 3D view; main.js loads it just before `world3d.js`, for the normal game and the campaign. Without that file the game draws as in V31 (`FX` is null in world3d.js, world3d-mood.js and world3d-env.js). Switches: `World3D.fx`.
- `graphics.html` is a test page with a switch for each effect; DEV panel, NEW tab turns all of them on and off. Mirror floors and soft shadows cost the most.

## Online squads (V32)
- `crawl/gear.js`: the blasters and parts of Late for Class with its own numbers; `crawl/bench.js`: the build screen. Saved builds: `Meta.p.crawlBuilds = [{ n: name, c: perk class, g: [blaster, ...parts] }]`, at most 5. Ownership is `ARMORY.owned`. Take the `stairs` line out of `HALLS` in `crawl/rules.js` and the stairwell is gone. `V` in `crawl/net.js` is 2: phones with the V32 version can't join a newer squad.
- `crawl/net.js`: host-authoritative. `CrawlNet.host` / `CrawlNet.guest` work over any link with `send`, `onmsg`, `onleft`, `close`; the links are `socket` (the relay), `room` (a private claude.ai test page) and `local` (`?net=local&lag=60&jitter=40&loss=0.03`, two tabs on localhost). Tests: `tests/net.js`, `relay/test.js`.
- A relay of your own: `npm run dev` in `relay/`, then open `http://localhost:<port>/crawl.html?net=http://localhost:8787` in several browser profiles.
- The host's phone has to stay on: a locked phone stops the run. After 5 seconds the first of the others who still answers gets Carry on without them, and the old host comes back as a guest in their own seat.
- `crawl/direct.js` (V33): wraps the relay link, and only that one; `room` and `local` stay as they are. Phones meet through the relay, then open direct WebRTC lines to each other (STUN from Cloudflare and Google finds the addresses). While all lines are open the relay gets one message in 10 seconds. A line that fails or goes quiet falls back to the relay within about 2 seconds, for that one player, and is tried again later. `?link=relay` forces the relay, for comparing. The corner text says "direct" or "through the relay". An older page without the file still works, through the relay. Test: `tests/direct.js`.
- `linecheck.html` is linked from nowhere: up to four devices open it, type the code, and see whether they talk directly and how fast. The live relay only answers pages from `oldfieldadamg.github.io`, so on real devices it works there only.
- **Switch online play off:** set `CONFIG.online.relay` to `''` (with a new version number, as for any release).

## Player banner and levels (V33)
- `player.js`: the banner, the one box for name and PIN on every page, and the clock for the levels. `Player.start({ at, live })`: `at()` names the menu the banner is on ('' hides it), `live()` is true while time counts. The title screen has no name field any more; `pin.js` is only left for the DEV practice.
- `Level` in `meta.js`: profile fields `play` (seconds), `seen` (what the last result screen showed) and `crawl` (Late for Class records). Level n+1 takes 5 minutes longer than level n, starting with 10.
- Unlocks in `armory/data.js`: `level` for 9 blasters, `crawl...` for 9 accessories. `BEFORE` is the old list: a save with `rules` below 2 gets everything it had by then into `kept` (`armory/profile.js`). The accessories that need a period take the 3rd (Worker PCAR), 7th (Faux scope), 11th (Metal BCAR) and 15th (Super BCAR).
- `ARMORY.owned(p, id)` answers on any page whether a player has a blaster or part, from the profile alone (`p = Meta.p`); `ARMORY.unlocked` is the same without the test version's "everything is open".
- V32 kept the best period only on the device (`hvz-crawl-best`). `Player.first` counts it once, for whoever opens the new version there first.
- A guest's progress moves to the name on sign-in (`Player.bring`; campaign counts go through `bring` in the profile, picked up by `armory/profile.js`).
- On every address except the public one, sign-in is only practice (Store key `practice`) and the player box has a button that adds 10 minutes.
- Class years are names for the difficulty (Freshman = easy, Sophomore = medium, Junior = hard); the code still says easy, medium, hard. Senior is not built.
