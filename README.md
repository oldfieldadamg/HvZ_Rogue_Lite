# HvZ: Christmas Survivors

A Christmas-themed survivors rogue-lite (Vampire Survivors style) based on Humans vs. Zombies foam blaster games, made for **Club Z13** (Detroit SDNC) event night. 16-bit-style pixel art drawn in code, original names, synthesized music: the only asset is the club logo.

**Running the club night (30 phones + projector leaderboard): see [EVENT.md](EVENT.md).**

**Tech:** static site (plain HTML + JS canvas). No build step, no npm. Online squads use a small relay (`relay/`), the shared leaderboard uses Firebase; everything else runs without a backend. Runs on GitHub Pages.

**Play it:** https://oldfieldadamg.github.io/HvZ_Rogue_Lite/

## Versions

Current version: **V33**. In the game, returning players get a **WHAT'S NEW** popup the first time they open a new
version; the **V33 - WHAT'S NEW** button (top right of the title screen) shows it again, with every older version below.

| Version | Date | Highlights | Details |
|---|---|---|---|
| **V33** | 2027-01-02 | Custom classes, new jobs, hallways, twists and campus areas in Late for Class, a player banner with one sign-in, levels that unlock blasters, a harder Classic, direct connections between phones | [V33](#v33-build-your-own-class) |
| **V32** | 2027-01-02 | Late for Class, an endless co-op run for up to four phones online, and new light in 3D: lamp shadows, mirror floors, surfaces with depth, softer shadows, richer colours, indoor lamps | [V32](#v32-late-for-class-and-new-light) |
| **V31** | 2026-12-31 | The armory with 20 blasters, the firing range with a chronograph and gyro aiming, challenges and unlocks, five test missions, one-line tips, half the level-ups, jams only in rain | [V31](#v31-the-armory-opens) |
| **V30** | 2026-12-29 | The whole campaign: six missions in order, stars and cards, live balancing, a real last stand, more music | [V30](#v30-the-whole-weekend) |
| **V29** | 2026-12-28 | The campaign: start screen, two missions with 3D briefings on both sides | [V29](#v29-the-campaign) |
| **V28** | 2026-12-27 | New props on every map, light and mood per map in 3D (shadows, reflections, mist, fire, animals), eight recorded music tracks, Next song in Settings | [V28](#v28-the-maps-come-alive) |
| **V27** | 2026-12-23 | Boss versions per stage with shields, Proton Pack from stage 3 and MOAB from stage 4, no XP in dart sweeps, a squad that keeps up, turning behind cover in ZTDM, DEV tag on the board | [V27](#v27-bosses-that-fight-back) |
| **V26** | 2026-12-23 | 3-minute ZTDM with players who use cover and push, touch stick with room for full speed, easier stage 2, match win credit, Antidote always sold after ZTDM | [V26](#v26-faster-ztdm-fairer-start) |
| **V25** | 2026-12-23 | Controller support, bug fixes from a full code review, screens that fit small phones, cleaner big fights, faster 3D | [V25](#v25-clean-up) |
| **V24** | 2026-12-22 | A 4-digit PIN per name protects online progress (needs the new Firebase rules) | [V24](#v24-a-pin-for-your-name) |
| **V23** | 2026-12-22 | A run survives the phone closing the game: RESUME RUN on the title screen | [V23](#v23-resume-your-run) |
| **V22** | 2026-12-22 | Nameless progress stays on the device, test copies never write saves, updates never mix versions, 3D files only for 3D players | [V22](#v22-saves-and-updates) |
| **V21** | 2026-12-22 | New 3D models for every character, bandana rules, Jack's rum, Boomer slingshot, one-magazine MOAB, manual Proton Pack and MOAB, frogs, gators and a dog, ZTDM fix | [V21](#v21-new-models) |
| **V20** | 2026-12-22 | Weather (rain, wind, heat wave, fog, snow, Kansas, Florida, New England) and day/night, in 2D and 3D, with switches in SETTINGS and dev menu buttons |
| **V19** | 2026-12-22 | Normal mode beside Christmas mode, SETTINGS on the title screen, dev menu in every version, bug reports, Terra-Scout, Scavenger, lipo fire, CampuZ Zecurity and The Dean, ZTDM Boomer and group-finding AI, Meowser and Seagull from photos, 3D textures and throw arcs | [V19](#v19-normal-mode-settings-and-bug-reports) |
| V18 | 2026-12-22 | Blasters redrawn from photos (Jolt, Outlaw, Stryfe, FDL-3), three.js 3D version of the whole game behind `?3d`, ZTDM phone score fix, no snow indoors | [V18](#v18-real-blasters-and-a-3d-version) |
| V17 | 2026-12-22 | Big-horde slowdown fixed, KrampuZ never freezes, squad-mates path around cover, camera slides past the edge, snaking conga line, Hold the Line cover, QR on the plain projector board | [V17](#v17-smoother-nights-krampuz-fixed) |
| V16 | 2026-12-18 | Classic scored in points (time + Brains + bosses + win), one random 5:00 mini boss then Zanta, rotation borders fixed, name tip spacing | - |
| V15 | 2026-12-18 | Z13 EVENT seeds (short checked codes, no upgrades, allowed characters), event link + QR, Z13 EVENT leaderboard, best score per player on every board, boss by 5:00 | [V15](#v15-z13-event-seeds) |
| V14 | 2026-12-18 | Event seeds + dev seed editor, KrampuZ + sock-bomb rescue, Hold the Line 3 zones, Super BCAR / Double Tap / Extendos, escort ring, ZTDM countdown lock + chatter, boomers leave, player name, Settings dev-only, dev gear tab | [V14](#v14-krampuz-hold-the-line-zones-new-blaster-mods) |
| V13 | 2026-12-18 | Music decoupled from the game, Proton Pack + MOAB auto-aim, CAMPAIGN leaderboard tab with the current version, Campaign wording, dev: spawn every unit + SANDBOX | [V13](#v13-music-on-its-own-auto-aim-big-blasters) |
| V12 | 2026-12-18 | Z13 Campaign rename, Classic map picker, Upgrades rename, music fixes, per-version leaderboard, character unlock fix, 3 s invulnerability after a save, stunned zombies ignored, tank shout/timer/lunge, ZTDM late boomer + tanks, boomers clear of objectives, squad blaster upgrades, OFD 6 s, Paula Zean double blast, closer sock bombs, super sweep popup, Add to Home Screen | [V12](#v12-z13-campaign-steadier-music-tougher-tanks) |
| V11 | 2026-12-17 | Stage briefing and STAGE CLEAR cards, objective bar and squad tips, boss at the objective + 4 minutes, CONTINUE AS ZOMBIE / RAGE QUIT, SUPER DART SWEEEEEEP, blaster-free sweeps, zombie OUT state, ZTDM last-human-standing rounds and team vests, exclusive specials, Invictus FORM VOLTRON, phone character cards, mute switch, `?dev` mode | [V11](#v11-clearer-stages-play-on-as-a-zombie-super-dart-sweep) |
| V10 | 2026-12-17 | PLAY RUN (ZTDM match + 3 objective stages with hidden bosses), dart sweep, Z Creds and the shop, standalone ZTDM (Red vs Blue), Invictus / DDW / OFD, Gingerbread Man, The Mod, The OZ, Mall Santa, cinematics, RUN leaderboard, iPhone sound fix, What's New popup | [V10](#v10-the-run-ztdm-scenarios-the-shop-new-characters-and-bosses) |
| V9 | 2026-12-17 | Turned squad-mates hunt you by name, socks on a button, turned-player respawn rules, offline app, run stats | [V9](#v9-playing-as-a-turned-human-socks-on-a-button-offline-run-stats) |
| V8 | 2026-12-17 | Phone jitter fix, specials found as gold stars, recoverable socks, the club's special infected | [V8](#v8-specials-you-find-recoverable-socks-the-clubs-special-infected) |
| V7 | 2026-12-17 | One-hit zombies, mid-run bosses (John Zena, The BFZ, Krampus), hardcore limited darts, the Z13 squad, shared event leaderboard | [V7](#v7-one-hit-rules-bosses-hardcore-darts-the-z13-squad) |
| V6.1 | 2026-12-17 | Playtest fixes: redrawn blasters, looser squad, first-time explainer cards | [V6](#v6-stages-survivors-loot-living-ai-real-blasters) |
| V6 | 2026-12-17 | Five stages, survivors loot, pixel-art Nerf blasters, stamina, living zombie AI, carols music engine, phone pass, event runbook | [V6](#v6-stages-survivors-loot-living-ai-real-blasters) |
| V5 | 2026-12-16 | Brains, Workshop, characters with specials, hardcore/upgrades boards, 16-bit sprites | [V5](#rogue-lite-layer-characters-and-new-stuff-v5) |
| V4 | 2026-12-16 | Jams, manual Proton Pack / MOAB, tank escorts, column rushes, the All of Us chant | |
| V3 | 2026-12-16 | Magazines and reloads, MOAB, flow-field pathing, bouncing darts, night lighting | |
| V2 | 2026-12-16 | Allied human squad, tagged humans turn zombie, red/green darts, music | |
| V1 | 2026-12-16 | First build: Christmas horde, bandanas, special zombies, Zanta Klaws | |

### Releasing a new version

1. Add an entry to the top of `CHANGELOG` in `changelog.js` (player-facing, short bullets).
2. Bump `CONFIG.version` in `config.js` (this is what triggers the popup) and both `VERSION` and `CACHE` in `sw.js` (so phones fetch the new files; `VERSION` must equal `CONFIG.version`).
3. Add a row to the table above and a `## Vxx` section below.
4. Run `node tests/all.js` (all four suites, split across CPU cores, about 2 minutes), then push to `main`.

## Play

Open `index.html`, or serve the folder (needed for nothing but convenience):

```
python -m http.server 8000     # then open http://localhost:8000
```

**Controls**
- Computer: WASD / arrows to move, **Shift to sprint**. Blasters fire automatically. Space or mouse click = manual shot (click aims at the cursor). E = character special.
- Phone: drag anywhere to move (virtual joystick); **push the stick out to the dashed circle to sprint**. Blasters fire automatically. FIRE button = manual shot, SPECIAL button = character special. Portrait and landscape both work; on iPhone, Share -> Add to Home Screen gives a full-screen app.
- **Stamina** (green bar under XP): sprinting drains it, it refills after a short rest. Run it empty and you are WINDED (slower until it recovers to 35%).
- **Esc / P** or the pause button: pause menu (Resume, Settings/Debug, Restart, Quit). The game also auto-pauses when the tab is hidden.
- **M** or the speaker button: music on/off (music and sound-effects volumes in Settings). Twelve public-domain carols are arranged live in the browser (melody + automatic bass/chords + drums and 16-bit arpeggios that kick in as the fight heats up); each stage has its own playlist and Zanta gets a Carol of the Bells boss theme. Every action has a synthesized sound effect. Audio starts after your first tap or key press.
- Debug (desktop only): `]` skips 1 minute, `L` forces a level-up. More in the Settings screen.

## The run (10 minutes)

1. **Phase 1 - human.** You start with a fixed number of computer-controlled human allies (default 10, tunable) who flee from and shoot zombies. A tagged human walks away for 5 s and then returns as a zombie (the horde grows; humans never respawn). Survive growing zombie hordes in a large fenced arena full of trees, snowmen, gift stacks and candy-cane fences (scrolls with you; minimap top right). Zombies wear **orange bandanas**. A shot zombie drops XP, takes its bandana off, walks away for 5 s, then comes back (maybe as a different type). The zombie count is **fixed** (default 30, tunable in Settings), so the horde is constantly cycling. Zombies get faster the longer the run goes (+6% per minute by default). Spent darts stay on the ground. Level up -> pick 1 of 3 upgrades.
2. **One tag turns you into a zombie.** Antidote (+1 tag) and Body Armor (+1 tag) stack, up to 3 tags total. Shield power-up = temporary invulnerability.
3. **Phase 2 - zombie.** For the rest of the 10 minutes, hunt the remaining humans (they flee and shoot back; if they shoot you down you respawn after 5 s). Humans you tag walk away and turn into zombies. If every human is tagged the run ends early. Zombies move slightly faster than humans.
4. **Zanta** (zombie Santa) arrives at minute 8. Darts and canes wear his health bar down; sock grenades stun him. He ignores armor/antidote. If you are still a human at 10:00 the run goes into **overtime** until Zanta is dead (humans win) or he tags you.
5. **Win:** be a human at 10:00 with Zanta defeated = "HUMANS WIN". Otherwise "ZOMBIES WIN".

**Score** = time survived as a human (best time is saved in your browser; tags as a zombie are shown as a tie-break/extra).

**Content**
- Other weapons: Sock Grenade (lobbed AoE + stun), Candy Cane (spinning melee) - both level up
- Present drops (random): speed boost, rapid fire, shield, antidote, body armor, cloak
- **Cloak** (blue glow stick): zombies and Zanta ignore you and *all auto-fire stops* until you fire manually, which reveals you.
- Blasters (magazine, then reload): Jolt 1 shot / 1s -> Outlaw 5 / 1s -> Stryfe 14 / 1.5s -> FDL-3 22 / 2s -> Proton Pack 500 (yellow Rival balls) / 3s -> **MOAB** (50 darts/s, one magazine of 500 and no reload: when it is empty your previous blaster comes back; offered from level 10). Stryfe/FDL-3/Proton/MOAB reload times were my picks: change them in `config.js` (`mag`, `reload`) or in the pause > Settings menu. The ammo panel at the bottom of the screen shows the magazine and animates the reload.
- Proton Pack and MOAB are manual: they never auto-fire. Aim with the mouse and hold click (or Space); on touch, hold FIRE: it aims at the nearest zombie in range, or straight ahead if there is none.
- Blasters jam in rain only ("Dart jam!" / "Aww jam it!"): 3s to clear, then it has to reload. Chance per blaster is `jam` in `config.js`; `player.jamScale` scales it (0 = off).
- When a human is tagged they become a zombie and must find a safe respawn first: break line of sight from every human, or reach the **Zombie Base** (marked circle near the arena centre). Until then they cannot tag.
- Late game (from 5:00, `zombies.tactics`): zombies shelter behind tanks as dart shields, and every ~28s a column of zombies lines up (orange dotted telegraph) then rushes together. When the last human turns the horde chants "All of Us, All of Us!".
- Humans wear an orange bandana on their arms. Darts are drawn at nerf-dart proportions and the rounds no longer glow.
- Pixel-art mode (`visual.pixel`, default 2; 0 = smooth) renders the world at 1/N resolution scaled up; the HUD stays crisp. Change it in Settings > Visuals.
- Spent darts bounce off obstacles and settle on the ground.
- Zombies walk around obstacles (grid flow-field) and a shot zombie only respawns once no human has line of sight to it (`zombies.sightRange`).
- Night mode: dark arena lit around you, allies, the trees (string lights), presents and Zanta. `lighting.darkness` in config/settings (0 = daylight); `visual.snowfall`, `visual.footprints` too.
- Zombies, arriving roughly a minute apart (times and caps are in `config.js` / Settings):
  - basic; **fast** (0:45)
  - **noodle** (1:30): waves a pool noodle, so it can tag from farther away
  - **shield** (3:00): darts bounce off its front and it turns slowly, so flank it, or bust the shield with a sock grenade
  - **boomer** (5:00): one hit plants it in place for 15 s, swinging its staff and shouting BOOM. Zombies you tag run to it, circle it, and respawn instantly. Dangerous to walk near
  - **tank** (7:00): cannot be eliminated, only stunned for 3 s

## Tuning / adding your club's rules

Everything lives in [`config.js`](config.js), and the most useful values can also be changed live from **Settings** (title screen or pause menu; saved in the browser, with Reset Defaults): weapons, zombie stats and spawn mix, upgrade weights, Zanta, timing (run length, Zanta arrival, respawn delays), arena size and seed, XP curve, theme colors. No code changes needed for balance edits.

## Files

| File | Purpose |
|---|---|
| `index.html` | Canvas + script tags |
| `config.js` | All tunable values |
| `game.js` | Game rules and simulation (no DOM) |
| `render.js` | Drawing and HUD |
| `input.js` | Keyboard, mouse, touch |
| `audio.js` | Music engine (carols, auto-arranged) + synthesized sound effects |
| `ai.js` | Zombie brains (sight, hearing, search, lunges, herds, hiding/peeking) and the ally squad |
| `bosses.js` / `bossdraw.js` | John Zena, The BFZ, Krampus (logic / drawing, health bars, screen-space name labels) |
| `vs.js` / `vsdraw.js` | Survivors layer: weapons, passives, evolutions, elites, chests, lamps, coins, conga lines (logic / drawing) |
| `stages.js` / `stagedraw.js` | The five stages: layouts, ice, belts, car alarms (logic / drawing) |
| `blasters.js` | Pixel-art foam blasters |
| `sprites.js` | 16-bit character sprites |
| `changelog.js` | Release notes and the WHAT'S NEW popup |
| `dev.js` | `?dev` mode: the DEV panel of skips and cheats for testing (never posts scores) |
| `meta.js` / `menus.js` | Brains, Workshop, characters, stage unlocks / their screens |
| `run.js` | V10 run: stages, carry-over, dart sweep, Z Creds, shop, items, FINAL STAND, scoring |
| `scenarios.js` | V10 stage objectives: Supply Run, Rescue, Escort, Hold the Line, Extraction, Signal Fires |
| `zdtm.js` | ZTDM (Red vs Blue team death match): rounds, teams, NPC AI |
| `cutscene.js` | First-time cinematics (Krampus, FINAL STAND) |
| `rundraw.js` | V10 HUD, sweep / bag / shop / team pick / end tally screens, scenario markers |
| `tests/sim.js`, `tests/v10.js` | Headless checks: `node tests/sim.js` and `node tests/v10.js` |
| `EVENT.md` | Club night runbook (hosting, shared leaderboard, projector, QR) |
| `storage.js` | localStorage saves + optional shared leaderboard |
| `settings.js` | Settings/debug screen definitions and saving |
| `main.js` | Screens and main loop |
| `sw.js`, `manifest.json` | Offline cache and install-as-app details |
| `stats.html` | Anonymous run stats page (reads `runs` from the shared database) |

## Deploy to GitHub Pages

Push to GitHub, then Settings -> Pages -> "Deploy from a branch" -> `main` / root. The game is at `https://<user>.github.io/<repo>/`.

## Rogue-lite layer, characters and new stuff (V5)
- **Brains** are earned after every run (time survived, zombies tagged, humans tagged, win/Zanta bonuses). Spend them in the **Workshop** (magnet, XP, speed, mags, reload, jam resistance, fire rate, extra allies, starting blaster, starting antidote, more Brains) and on **Characters**. Prices and effects are in `config.js` > `meta`.
- **Modes:** *Upgrades* uses your Workshop upgrades and selected character. *Hardcore* ignores all of it and has its own leaderboard (and earns x1.3 Brains).
- **Characters** (each has an **E** special move, or the SPECIAL button on touch): Survivor (Hustle sprint), Sock Ninja (Sock Storm: a ring of 8 stunning socks), Sniper (Overwatch Shot: a piercing beam), Engineer (Gift Barricade: a temporary wall that blocks zombies and darts).
- **Spitter zombie** (from 2:30): holds at range and lobs a dodgeball. A hit stuns you for 5s until a human touches you; allies run over to cure you (and you can cure them). Allies also stick close to you now.
- **Chatter:** zombies and allies mutter lines ("brainssss", "when is lunch"...). Edit `chatter` in `config.js`.
- **Effects escalation:** the more powered up you are (blaster tier, socks, canes, level, power-ups), the more candy-coloured pixel confetti, trails and screen shake the game throws out (`juice`).
- **16-bit sprites:** characters are now palette-swapped pixel sprites with walk frames and facing (`sprites.js`). `visual.sprites = 0` brings back the old vector shapes.

## V6: stages, survivors loot, living AI, real blasters

**Stages** (STAGE button on the title). Survive the listed time on one to unlock the next (`?event` in the URL, or Settings -> "Unlock all stages", opens them all):

| Stage | What's different |
| --- | --- |
| Snowy Backyard | The original: trees, snowmen, presents. |
| Frozen Lake | Big ice sheet in the middle: everyone slides, zombies too. Fishing huts and reeds on the shore. |
| North Pole Workshop | Indoors. Conveyor belts carry you, the horde, darts and gems around the toy factory. |
| Mall Parking Lot | Detroit, Christmas Eve. Darts that hit a car set off its alarm and every zombie in earshot comes running. Lots of lamp posts. |
| Candy Cane Forest | Dense and dark. Spitters love it. |

**Survivors layer** (borrowed from Vampire Survivors and friends, adapted to HvZ):
- **Gadgets + passives:** up to 4 gadgets (Snowball, Ugly Sweater aura, Nutcracker sentry, plus the dart/sock/cane line) and 5 passives (Cocoa, Mittens, Boots, Sweater, Tinsel, Snow Globe, Star, Extra Hands). Inventory shows top-left.
- **Evolutions:** a maxed gadget + its passive evolves when you open a chest: sock + tinsel = Stocking Stuffer, cane + mittens = Peppermint Twister, snowball + snow globe = Blizzard, aura + cocoa = Hideous Holiday Sweater, sentry + sweater = Nutcracker Battalion.
- **Elites** (big glowing zombies) drop **treasure chests**: 1, 3 or 5 items with a slot-machine reveal, plus candy coins. Arrows at the screen edge point to chests.
- **Lamp posts** break and drop cocoa (heal), magnet, freeze, Christmas miracle (clears the screen), coins or a big gem.
- **Candy coins** turn into Brains at the end of the run. **Conga line** events: a long line of zombies marches straight across the map. Gems merge when too many lie around.
- Level-up has **Reroll / Skip / Banish** (2 each per run).

**Living AI:** zombies see (line of sight) and hear (shots, alarms), search where they last saw you, wander in herds, lunge when close (watch for the wind-up), and stagger when hit. Ally humans have names and personalities (brave, cautious, scout, sock-thrower), hang around you as a loose squad (milling about, pausing, glancing around on their own), each watch their own direction and pick their own targets (but always cover zombies about to tag you), kite, sprint, reload, call out "Behind you!", and carry real blasters.

**Specials are announced:** a banner and a fanfare every time. The first time a player meets one (each zombie type, elites, conga lines, Zanta and their own special move), one line says what to do about it, and the game goes on. Remembered per browser; Settings can turn the tips off or show them all again. The lines live in `CONFIG.intros`.

**Level-ups:** half as many as in V30, and a card is worth two levels (`xp.perPick`). Cards that lasted only a few seconds (cloak, speed, rapid, shield) come up only when there is nothing better left.

**Blasters:** pixel-art Jolt (blue/white, orange priming handle), Dart Zone Max Outlaw (red/white revolver), Stryfe (white/blue with the vertical mag), FDL-3, Proton Pack (with backpack and hose) and the spinning MOAB, drawn from photos of the real blasters. Every one has an orange tip.

## V7: one-hit rules, bosses, hardcore darts, the Z13 squad

**Fundamental rules:** standard zombies go down to **one hit**. Shield zombies block from the front, so shoot them from the side. Tanks can only be stunned. Elites and bosses have **health bars**.

**Bosses** (one from each pool in `CONFIG.bosses.schedule`, then Zanta as the finale), each with a health bar at the top, a name over its head, an explainer card the first time, and a treasure chest when it goes down (+30 Brains):

| Boss | Moves |
| --- | --- |
| John Zena | "YOU CAN'T SEE ME!": goes invisible (darts pass through), then winds up and charges in a straight line (red lane). Charging into a tree or wall knocks him silly. |
| The BFZ | The Big Frosty Zombie: huge, slow, 220 HP. A red ring fills under him, then the stomp stuns everyone inside. Yells for backup. |
| Krampus | Crouches, then pounces onto the spot you were standing (landing circle). Helpless for a moment after. |

**Hardcore = limited darts.** You start with 50 darts (counting the ones in your blaster). Every dart you fire lands on the ground and glints; walk over your own darts to pick them back up. Some gift boxes are blue **AMMO** resupply boxes (+30 darts, +60 Proton balls), and tagged-out zombies sometimes drop one. The MOAB shares your darts (carry up to 500); the Proton Pack has its own 200 balls. All of it is in `CONFIG.ammo` (`hardcore: 0` turns it off).

**The squad** uses Club Z13 names (`CONFIG.humans.names`), wears orange bandanas tied round the upper arm, and names are drawn sharp in dark pills on top of the night lighting. Every so often a squad-mate wanders off on their own ("I got this!") and the rest react: "What are you doing? Get back here!", "Welp, Tim is definitely dead", "Called it." if they get tagged.

**Zombie chatter:** tagged-out zombies mutter ("aww man", "this zucks", "I want a recount"), shields taunt, and a column lining up for a rush hypes itself up ("LET'S GOOO", "on three!", "Spike's mine!"). All lines are in `CONFIG.chatter`.

**Sneaky late game** (`CONFIG.ai.sneak`): from about 5:30 some zombies duck behind trees/walls/cars, peek out, then spring and rush you, and hunters put on short bursts of speed as they close in.

## V8: specials you find, recoverable socks, the club's special infected

- **Mobile jitter fixed**: in pixel mode the camera is locked to the player's pixel-snapped spot (before, the
  player and camera rounded separately and hopped a pixel back and forth). The touch sprint ring has a gap
  between turning on and off, and speed changes ease in.
- **Special moves are a second progression slot.** You start without one. Gold star gifts appear (first at
  ~40s, gold star on the minimap): the first gives your character's signature move, later ones level it up
  (faster recharge, harder hit) or swap it for another character's move.
- **Everyone carries 3 socks**, in every mode. A thrown sock lands where it went off; walk near it and it
  flies back to you (pickup range, like XP gems). Hardcore darts are pulled in the same way.
- **Reloading**: R (or the RELOAD touch button) reloads any blaster except the Jolt. Proton Pack 5.5s; the MOAB cannot be reloaded.
- Zombie speed bursts are milder (x1.15) and only from 8:00.
- A squad-mate never gets the name you typed in.
- From the club's special infected list:
  - **Tank**: still a 3s stun only, but it always gets one step and a swipe when the stun wears off.
  - **Sapper**: darts don't stop it and it can't tag; it tears down a piece of cover (your barricade first), then walks off.
  - **The Demon**: darts don't stop it; its tag *possesses* a squad-mate, who hunts another human. Tagging someone frees them;
    you can mercy-shoot them; after 10s the Demon takes them.
  - **The BFZ**: two full-length pool noodles (long reach), keeps his health bar. Can't be stunned, but every hit
    staggers him until 3s without one, and while staggered his tags only stun you.
  - **Jack Sparrow** (late): a stumbling tank asking where the rum went. Stun him and touch him to steal his 4 flags;
    all 4 = a chest and +50 Brains.
- **Krampus** (late game, 7:00-9:00): walks in, grabs a squad-mate (never you), and carries them off to join the horde.
  Nothing stops him; stand in his way and he flattens you.

## V9: playing as a turned human, socks on a button, offline, run stats

- **Turned squad-mates** keep their name (green pill) and come after you: "I'm coming for you, <your name>!",
  "This is what you get for not protecting me!". Once you've turned too, they cheer you on instead.
- **Socks are thrown with a button**: SOCK on touch (bottom right), Q on a keyboard, at the nearest zombie.
- **Touch buttons**: FIRE only shows for the manual-aim blasters (Proton Pack, MOAB) or in hardcore. No RELOAD
  button (R still reloads on a keyboard).
- **Human bandanas** are on one arm only.
- **When you turn**: you can move right away. You respawn once no human can see you AND you're 10 body
  lengths from the nearest one, or press BASE (touch) / R (keyboard) to respawn at the Zombie Base after 2s.
  The Zombie Base is now in a corner or along an edge, picked at random each run.
- **Phones**: the game pauses when you switch apps. Vibration on tags, socks, specials (Android; Settings).
  If a phone can't keep up, low effects switch on by themselves (no snowfall/footprints, fewer particles).
- **Offline**: the game is cached on the phone (service worker + `manifest.json`), so after one visit with
  signal it loads at the field with none. Scores (and stats) wait in an outbox and are sent when signal is back.
  On iPhone: Share -> Add to Home Screen. On Android: menu -> Install app.
- **Run stats**: every finished run sends anonymous numbers (no name) to the database's `runs` list:
  stage, mode, character, survival time, what turned you, level-up picks, special, phone or not, FPS.
  Open **`stats.html`** to see what is killing people and which picks work. Needs the `runs` rule (EVENT.md).

## V33: build your own class

- **Late for Class:** seven jobs in a shuffled order with a boss every 4th period, four kinds of hallway between the rooms, five twists from the 5th period, four campus areas. All in `crawl/rules.js`.
- **Custom classes** (`crawl/bench.js`, numbers in `crawl/gear.js`): a perk, an unlocked blaster and its parts, up to five saved with the profile. A door can give a blaster upgrade for the run.
- **Banner, sign-in and levels** (`player.js`, `Level` in `meta.js`): time played in any mode gives levels, levels open blasters, campaign and Late for Class open accessories. Nobody loses what they had.
- **Direct connections** (`crawl/direct.js`): phones in a squad talk straight to each other where they can, and through the relay where they can't. Phones with V32 can't join a V33 squad.
- **Harder Classic** (`CONFIG.classic`, also Hardcore Classic; `on: 0` brings the old one back):
  - horde 34 all along, now growing from 2:30 to 61 at 8:00 and 88 at 8:45; new zombies join from 900 away, before 450
  - special zombies get likelier from 5:00 (double at 7:30, triple at 10:00), and from 8:00 twice as many can be up at once
  - column rushes of 14 every 20 s, before 9 every 28 s
  - mini bosses at 4:00, 6:30 and 9:00, before one at 5:00; the last boss has 1,180 health and a shield, before 400
  - antidote and armor in gift boxes at weight 0.75, before 1.5
  - with the whole Workshop bought: horde +30%, zombies 25% faster, a level costs 4 times the XP; half the upgrades give half of it
- **Balance elsewhere:** no number in Z13 Run, ZTDM or the campaign changed.

## V32: Late for Class and new light

**Late for Class** (`crawl.html`, Co-op on the start screen) is an endless run for a squad of four: generated sections, checkpoints that lock behind you, mini bosses and bosses, four classes, bots in every empty seat. It has its own rules and numbers in `crawl/rules.js`; Z13 and the campaign keep theirs.

**Online:** one player taps Host a squad and gives the others a four-letter code. The host's phone runs the rules, the others send what they press (`crawl/net.js`). Messages go through a small relay on Cloudflare (`relay/`, see `relay/README.md`), whose address is `CONFIG.online.relay`. If that is empty, Host and Join are switched off and everything else works. The relay stores nothing.


- **Only the 3D look changed.** No rules, balance or save format. The 2D view is the same as before.
- **`world3d-fx.js`** holds nine effects: depth and shine of surfaces, darker corners, soft shadows, mirror floors, light through leaves, lamp shadows, indoor lamps, colour grade. Each one has a switch in `World3D.fx`; the DEV panel (NEW tab) turns all of them on and off.
- **Slow phones:** soft shadows and mirror floors are only drawn at the highest quality step, which the game leaves by itself when frames are slow.
- **Test page:** `graphics.html` shows every map and effect, old and new.

## V31: the armory opens

- **Armory** (`armory/`, on the campus screen of the campaign): 20 blasters, 51 parts, paints and charms, four classes. `data.js` holds them all, `page.js` and `room.js` are the screen, `campaign.js` puts your loadout into the missions, `profile.js` keeps it.
- **Firing range** (`armory/range.js`, `range-room.js`): free fire, a chronograph and three scored courses. No jams. Gyro aiming on phones.
- **Speed cap:** every blaster is set up for HvZ, 120 feet a second or less on average (`ARMORY.CAP`). A part that goes over it works at the range and stays behind in missions.
- **Challenges** unlock blasters and parts. They count from V31 on. Weekend, cards, loadout and progress are part of the player's profile now: same name, same PIN, any device. A weekend started in V30 goes on where it was.
- **Test missions** (`campaign/deer.js`, `kevin.js`, `raid.js`, `float.js`, `seat.js`): a second list on the campus screen. They never touch the weekend.
- **The normal game:** one-line tips in place of the cards that stopped the game (`CONFIG.intros`), about half the level-ups with two levels a card (`xp.perPick`), and jams only in rain (`weather.js`). A run saved in V30 is not opened, as with every new version.
- **Tests:** `node tests/armory.js`, `node tests/twists.js`.

## V30: the whole weekend

- **Missions:** 0 Hold the line, 1 Get the snacks, 2 Push the professor, 3 Lights on, 4 Get the interns, 5 Catch the last bus. Played in order, one go each per weekend.
- **Stars and cards:** one card per star (`campaign/stars.js`), saved on the device under `hvz-campaign-v1`. No accounts and no online copy.
- **Live balancing:** `RULES.live` in `campaign/mod.js`. The last stand aims at no more than 5 people left on Medium, 3 on Hard and 7 to 10 on Easy (`top` and `plan` in `campaign/final.js`).
- **Crowds:** `Invite.apart` keeps characters out of each other, in the campaign only; waiting groups stroll about their corner (`roam`).
- **Music:** `campaign/radio.js`, six more songs and a mood per mission.
- **Tests:** `node tests/stars.js`, `node tests/missions.js`; robot players: `node tests/campbots.js`.

## V29: the campaign
- The start screen (in `index.html`) offers **Z13**, the normal game, or the **Campaign**. Links with `?event`, `?seed`, `?board` or `?dev` skip it.
- The campaign is its own page, `campaign.html`: the same game files plus the folder `campaign/`. That way its slower pace and its rules never reach the normal game.
- Mission 1 "Get the snacks" and Mission 2 "Push the professor", each with a human and a zombie briefing, three difficulties, and a switch of sides when you are tagged.
- It sends no scores or run statistics, and it cannot change a player's upgrades, saved run or seeds. Bug reports do work.
- `campaign.html?dev` shows the Test menu (skip, turn zombie, restart and more).
- Map data: OpenStreetMap contributors, ODbL (openstreetmap.org/copyright). Building names are made up.
- The button Z13 CAMPAIGN is now called **Z13 RUN**.

## V28: the maps come alive

- **Props:** `PROPS` in `stages.js` says which piece of cover becomes which prop. They replace a piece on the same spot, so routes stay the same. 3D models: `world3d-props.js`. 2D pictures: `assets/props.webp`, cut up by `PROP_ART` in `stagedraw.js`.
- **Light and mood (3D):** `world3d-mood.js`. `LOOKS` holds the sky, light, fog, mist and gloss per map, by night and by day. The bundled three.js has no `ShaderMaterial`: patch a `MeshBasicMaterial` instead.
- **Music:** `Music.TRACKS` in `audio.js`. The files are fetched one at a time while another song plays and kept in the cache `hvz-z13-music`, which updates leave alone. `winter: true` = also at Christmas. Authors and licence: [Music credits](#music-credits).
- **Speed:** about 20 to 30% more graphics work than V27 on a PC; not measured on a phone.
- **Tests:** `node tests/v28.js`. Dev menu, NEW tab: walk to the next new prop, next song.

## V27: bosses that fight back

Design: [docs/superpowers/specs/2026-12-23-v27-design.md](docs/superpowers/specs/2026-12-23-v27-design.md). Numbers in `config.js`.

- **Bosses:** `bossTiers` holds the health per boss for stages 2, 3 and 4, the shield (`ward`), speed and attack rate. Zanta only in stage 4.
- **Blasters:** `fromStage` on the Proton Pack (3) and the MOAB (4); from stage 3 a blaster card is always offered until you hold a Proton Pack. Classic has no lock.
- **Sweeps:** XP gems are removed when a dart sweep starts.
- **Stage 2:** `calm` = no weather; normal XP per level.
- **Squad:** `humans.keepUp`: too far away, they run at your speed until they are back.
- **ZTDM:** `turnSec`, `turnMaxSec`: tagged humans hide first, then turn. `npcOnPlayer` 3. Two tanks at most.
- **Leaderboard:** dev runs carry `dev: true`: orange DEV tag, no rank, no Brains, left out of `stats.html`.
- **Tests:** `node tests/v27.js`. Dev menu, NEW tab: John Zena in each version, MOAB in hand.

## V26: faster ZTDM, fairer start

Design and targets: `docs/superpowers/specs/2026-12-23-v26-design.md`. Checks: `tests/v26.js`.

- **ZTDM clock** (`CONFIG.zdtm`): 3-minute rounds, noodles and shields from 1:15, two tanks and a boomer at 2:00 (`heavies`). Still best of 3 in the campaign, two wins in a row end it.
- **ZTDM players** (`zdtm.js`): three back players with Seagulls, three flankers, the rest push. They sprint to cover at GO (`zdRush`), move from cover to cover, lean out to shoot and reload hidden (`zdCover`), and push when the other side is short of players, reloading or just lost someone. At most `npcOnPlayer` (2) enemies target you at once.
- **Credits and shop:** winning the campaign's ZTDM match pays `story.zdtmWinCred` on top of the sweep. The shop after ZTDM always offers `shop.afterZdtm` (Antidote); the other slots and later shops are random.
- **Touch stick** (`input.js`): full speed at 50 px, sprint from 100, sprint stops below 85. Close to a screen edge, reaching the edge counts as sprint.
- **Stage 2:** the horde builds up from 12 to 18 by 4:00 (`ramp`, was 24 all along), fast 1:30, noodles 2:30, spitters 3:20, and level-ups need a third less XP (`xpMult`). The trapped squad-mate in Rescue is a third closer and out in 4 seconds.
- **End screen tip** (`CONFIG.tips`), chosen by what tagged you. Run stats also list the missions you passed (`run.passed`).

## V25: clean-up

- **Controllers** (`pad.js`): any pad with the browser's "standard" layout. Left stick moves, right stick aims, RT shoots, LT or L3 sprints, bottom button or LB special, right button or RB sock, left button reload or base, D-pad items 1-4, Start pause. In menus the stick or D-pad moves the highlight, bottom presses, right goes back, the right stick scrolls. The game talks about places, not letters, because letters differ per brand. SETTINGS > Controller shows the picture, lights up what is pressed and lets players set their own buttons (saved per controller on the device). A lost pad pauses the game. Names still need a keyboard or touch. Tested with a pretend pad, not yet with a real one.

Most fixes have a test in `tests/v25.js` that failed before the fix.

- **Fights:** `drawLabels` in `bossdraw.js` moves or drops names and shouts that would overlap. Names of places on the ground go through `lateLabel`.
- **Screens:** `fit()` in `render.js` shrinks a line of text until it fits. Checked at 568x320, 667x375, 375x667, 812x375 and 1280x720.
- **3D:** one mesh per character (about 60% fewer draws in a crowd). If a phone refuses the shader, the game falls back to 2D.
- **Rules that changed in play:** barricades last their full time, Double Tap really doubles very fast blasters, the Sock Ninja is no longer offered the Candy Cane.
- **Trying it on a phone before release:** `python -m http.server 8137` in this folder, then open `http://<this PC's Wi-Fi address>:8137` on a phone on the same Wi-Fi. Copies on a home network never write to the online scores or saves.
- **Robot players:** `node tests/robots.js <first> <last>` plays whole seeded runs and reports crashes, stuck runs and incomplete saves.

## V24: a PIN for your name

- Online progress is saved at `vault/<name>/<secret>`, where the secret is made from the name and a 4-digit PIN (`meta.js`, screen in `pin.js`). The database rules never list the secrets and allow one per name.
- **The rules in [EVENT.md](EVENT.md) must be published in Firebase.** Until then the game saves the old, open way by itself and asks nobody for a PIN. Release the game first, then publish the rules.
- Open saves from before V24 become read only and move over when someone sets a PIN for that name. The first person to do so owns the name.
- **Forgotten PIN:** see EVENT.md, step 2.3.
- **Limits:** it stops mix-ups and pranks, not someone who writes a program to try every PIN. Leaderboard scores can still be faked.

## V23: resume your run

- Phones drop web pages from memory whenever they like. The whole run is now saved in the browser (`resume.js`) and **RESUME RUN** on the title screen continues it, paused.
- **Saved:** when the game goes to the background, on pause and quit, at every level-up, shop and card, and when you are turned. If the game crashes mid-fight, you go back to the last of those.
- **One run per device.** A new run replaces it, the end of a run removes it, and a run from another version is not opened (the title screen says so).

## V22: saves and updates

- **Saves:** without a name, progress stays on the device. With a name it also goes online. A test copy on localhost reads online saves but never writes them.
- **Not protected yet:** anyone who types a name still gets, and can change, that name's online save.
- **Updates:** `sw.js` downloads the whole new version, checks `config.js` for the right version, then switches. The title screen reloads by itself; a run in progress is never interrupted.
- **3D files** (about 1.3 MB compressed) are only stored for players who switch 3D on, and deleted when they switch it off.
- **Test copies** run without the offline copy. Add `?sw` to test it on localhost.

## V21: new models

- **Models:** made in Blender by `art/chibi.py`, exported by `bash art/export-models.sh` to `world3d-models.js` (do not edit that file by hand). Players and squad-mates are about 1,250 to 2,850 triangles without the blaster, zombies and bosses about 1,150 to 1,850, the golf cart 3,100.
- **Bandanas:** humans on the arm, zombies on the head, off while stunned or out. The Tank's orange vest always stays on.
- **Jack:** a bottle of rum appears with him. Carry it to him for a chest and 100 Brains; he does not come back that run.
- **Boomer:** plants when shot. Zombies circle half a lap and are flung out. He does not tag. One at a time, except on stage 4.
- **Blasters:** the Proton Pack and MOAB are manual; the MOAB has one magazine of 500.
- **Animals:** frogs and gators (Florida), frogs (Mud Bowl, sometimes), a dog (some tornadoes). They never hurt anyone.
- **Speed:** 150 zombies take about 9 ms a frame on the development PC (V20: 6.6 ms). Not measured on a phone.

## V20: weather and time of day

- Rules in `weather.js` (all numbers in `CONFIG.weather`), looks in `weatherdraw.js` (2D and screen effects) and `weather3` in `world3d.js`.
- **When:** campaign stages 2 and 3 roll none, rain, wind, heat, fog or snow (snow only in normal mode); stage 4 rolls none, Kansas, Florida or New England. Every outdoor map rolls day or night. Classic keeps clear skies unless the dev menu picks one. Indoor maps have neither.
- **Rain** is the only weather in which blasters jam, a little less often than they used to when dry (`rainJam` 0.85). **Wind** moves darts up to 20% of their flight off target. **Heat wave** takes 20% stamina. **Fog** hides what is far away.
- **Kansas:** wind, two tornadoes every 45 s for 8 s. Riders can't be tagged or shot, nor for 3 s after the drop. Mission VIPs are never picked up.
- **Florida:** rain, lightning every 30 s with a 3 s ring. Humans in it are stunned 3 s and can't be turned; zombies go out and respawn by the rules (tanks are stunned, as always). Florida ignores day and night.
- **New England** switches between Kansas, Florida and nothing every minute.
- **SETTINGS:** Weather and Time of day. A seed gives everyone the same weather, and a Z13 EVENT code ignores the two switches. Each score records its weather (`wx`).

## V19: normal mode, settings and bug reports

**Two themes, one game.** SETTINGS > Christmas mode. It is on from December 1 to January 1 and off for the rest of the year, unless the player picks. Both themes share rules and leaderboards; each score records its theme.
- The tables in `config.js` and `stages.js` are the Christmas version. `theme.js` lays the normal names, bosses and looks over them and can put everything back. `themedraw.js` draws the normal scenery.
- Normal mode: The Backyard, Mud Bowl, Dart Factory, Dark Woods and Mall Parking Lot; The Dean instead of Zanta; CampuZ Zecurity (golf cart) instead of KrampuZ; no Mall Santa, Gingerbread Man or Snowball Flinger; five EDM tracks.
- **SETTINGS** (`options.js`) on the title screen and in the pause menu: Christmas, 3D, music, sounds, vibration, low effects, dev menu. 3D switches without a reload.
- **Dev menu in every version.** The NEW tab holds everything this version added. A run it was on for never posts scores, stats or Brains, and turning it off puts all game rules back.
- **REPORT A BUG** sends a small picture, the comment (400 characters) and technical details, no name, to `bugs` in Firebase. **Needs the new `bugs` rule from EVENT.md.** Until then reports wait on the phone. A copy on localhost never sends.
- **Terra-Scout** follows you for 6 to 10 s and returns after its cooldown (Battalion: three). In Christmas mode it is still the Nutcracker. **Scavenger:** 5 levels, both modes. **Lipo fire:** rare, campaign stages 2 to 4, only for Stryfe, FDL-3, Proton Pack and MOAB; harmless.
- **AI:** zombies far from everyone head for the human group, separated squad-mates walk back to it, ZTDM gets its Boomer. Expect a busier horde than V18 at the same difficulty.
- **3D:** one 128-pixel texture made in code covers wood, leaves, brick and grit. Dodge balls and socks arc. The music clock now also runs from the frame loop.
- **Hold the Line** zones are placed in the open and away from each other.

## V18: real blasters, and a 3D version

**Play it in 3D:** https://oldfieldadamg.github.io/HvZ_Rogue_Lite/?3d (the normal link is still the 2D game)

- **3D view:** three.js draws every map, mission, boss and mode. It only reads the game, so rules, scores, seeds and progress are the same in both. HUD, menus and names are the 2D ones on top.
- **Nothing 3D is loaded without `?3d`.** If WebGL or a file is missing, the game stays 2D.
- **Slow phones:** the 3D view steps its quality down by itself (resolution, shadows, snowfall) and remembers that for a week.
- **Blasters:** Jolt, Outlaw, Stryfe and FDL-3 redrawn from photos, as pixel art (`blasters.js`) and as 3D models (`world3d-guns.js`). The HUD icon shows the blaster you hold.
- **Also fixed:** the ZTDM score was hidden behind the sprint bar on upright phones; the indoor ZTDM maps had snow and bushes on the floor.
- **Roll back:** see "Rolling back" in `docs/HANDOFF.md`. The V17 release is tagged `v17`.

## V17: smoother nights, KrampuZ fixed

- **Slowdown:** every zombie now has the same set of fields from birth (`zombieObj` in game.js), so browsers run the horde code much faster. Darts are drawn in batches, small repeating sounds are capped, and made-up path targets share a cached route. New per-zombie field? Add it to `zombieObj`.
- **No more slow motion:** a slow frame is caught up in up to 3 steps. The slow-phone detector averages frame time, and low effects also lowers the resolution.
- **KrampuZ** always exits past the map edge, finishes the job if you turn, and a dart sweep frees his victim. He never takes the VIP or the trapped squad-mate. He has an off-screen arrow and a minimap dot.
- **Squad-mates** use pathfinding when something is in the way.
- **Camera** slides `CONFIG.visual.edgePad` past the map edge.
- **Conga line:** one line that snakes around the map once (`CONFIG.vs.conga`: gap, snake, snakeLen).
- **Hold the Line:** cover is evenly spread with gaps you can always walk through (`coverGap`).
- **Projector:** plain `?board` shows a QR code for the regular game.

## V15: Z13 EVENT seeds

**Event codes**
- Made in the dev SEED EDITOR (Z13 CAMPAIGN, then SEED EDITOR in `?dev`). A code looks like `Z13-GD8TWAD`.
- The code fixes each stage's mission and boss and the characters players may pick (the first 4 by default).
- Event runs never use Workshop upgrades. Players still earn Brains.
- Players can pick any allowed character, even one they haven't unlocked.
- A check letter rejects typos (about 31 in 32 wrong codes). Letters I, O, 0 and 1 are never used.
- NEW CODE keeps the same rules with a fresh code, which gives you a fresh event board.

**Sharing it**
- The editor shows the code, its QR code, COPY CODE, COPY LINK and OPEN PROJECTOR.
- The link is `?event&seed=Z13-XXXXXXX`: every map open, with the code already filled in on the Z13 CAMPAIGN seed screen.
- The projector board `?board&seed=Z13-XXXXXXX` opens on the Z13 EVENT tab for that code, with a SCAN TO PLAY QR code.

**Leaderboards**
- A new EVENT tab shows only event-code scores, for the code you type (or NEXT EVENT).
- Event scores don't appear on the normal CAMPAIGN tab.
- Every board now lists each player once, with their best score.

**Fairness**
- The stage boss arrives when the mission is done, or at 5:00, whichever comes first. A "BOSS IN 59s" countdown shows in the last minute. No points are taken away.

## V14: KrampuZ, Hold the Line zones, new blaster mods

**Event seeds**
- Z13 CAMPAIGN opens a seed screen. Type a seed, tap one of your saved seeds, or leave it empty for a random seed.
- The end screen shows the campaign's seed and a SAVE SEED button (saves it on this device and copies it).
- Any word (say SNOWDAY) gives everyone who types it the same mission and boss on every stage.
- Scores remember their seed (shown under the name). On the CAMPAIGN leaderboard, type a seed to show only its scores, or tap NEXT BEST SEED to step through seeds from the highest top score down. Empty = all.
- The top score on every board wears a crown.
- Dev SEED EDITOR (on the seed screen in `?dev`): pick each stage's mission and boss, which characters are allowed, and UPGRADES ALLOWED / NO UPGRADES (Workshop upgrades off). It makes a code like `Z13-HOLD.ZENA-ESCORT.MOD-FIRES.BFZ-C013-N` to hand out. COPY CODE copies it.

**KrampuZ** (renamed from Krampus everywhere on screen)
- While he carries a squad-mate off, chase him down and land a sock bomb on him.
- He yells "ARG MY SACK!", drops your squad-mate (who thanks you) and leaves.
- The first KrampuZ of a run (the cutscene one) can't be stopped; every later one can.

**Missions**
- Hold the Line: 3 zones in a row, 45 seconds each, with gift-box cover around every zone. The clock only runs inside the ring.
- Escort: the squad forms a loose ring around the VIP.

**New level-up cards**
- **Super BCAR**: an orange suppressor on your blaster. Tighter shots and more range, up to 3 levels.
- **Double Tap**: every shot is a 2-dart burst. Not offered on the Jolt.
- **Extendos!**: +30% magazine size, up to 3 levels.

**ZTDM**
- Nobody can move or shoot before GO.
- Squad-mates call out a plan ("I'm going left!", "Idk where I'm going!", ...).

**Other**
- A boomer that finishes booming walks off and stays gone for 30 seconds.
- Your name shows under your player.
- Settings is only in the dev version. If a browser still has custom gameplay settings from before, a red warning says its scores won't count, those scores aren't posted, and a button resets them.
- Dev: a GEAR tab to switch to any blaster or special move. The panel stays open after spawning, so you can add several in a row.

## V13: music on its own, auto-aim big blasters

**Music**
- The music is decoupled from the game. It plays every song in a shuffled loop at a fixed tempo and intensity.
- Stages, bosses and the action no longer change it.
- The scheduler queues a full second of notes (it was 0.3 s), so slow frames on a phone can't starve it, and it resumes on any tap.

**Blasters**
- (V13 to V20; since V21 they are manual.) The Proton Pack and MOAB auto-aim like every other blaster. They're still louder: zombies hear them from further away.

**Wording**
- The leaderboard's first tab is CAMPAIGN, labelled "V13 Z13 Campaign"; Classic is labelled with the version too.
- The end screen says CAMPAIGN OVER and "Saved to the CAMPAIGN leaderboard".

**Dev (`?dev`)**
- The SPAWN tab lists every zombie type, plus elite zombies, a conga line, every boss, The OZ, Zanta, Krampus and squad-mates.
- SANDBOX opens the selected classic map with no horde, no squad and no timed events, with god mode on. CLEAR EVERYTHING empties it again.

## V12: Z13 Campaign, steadier music, tougher tanks

**Menus**
- PLAY RUN is now **Z13 CAMPAIGN**.
- CLASSIC opens the map picker; PLAY on a map starts it, so the title screen has one less button.
- Workshop is now **UPGRADES**, and the mode button reads NORMAL / HARDCORE.
- An ADD TO HOME SCREEN button installs the game on Android or shows the iPhone steps.

**Fixes**
- Music keeps a steady tempo. It no longer speeds up with the action or for bosses, which sounded like glitching.
- Boss music waits until a boss has really arrived or left before switching, instead of restarting each time the check flickered.
- The music scheduler can't stop for good after an error, and a suspended audio context is resumed reliably.
- Leaderboards only show the current version's scores. Older scores stay stored; nothing is deleted.
- `CONFIG.meta.allChars` had been left on since V10 testing, so every character was unlocked for everyone. It's off now. Only `?dev` turns it on, for that session only, and the unlock switches are gone from Settings.

**Gameplay**
- After an antidote, body armor or riot armor saves you, you get 3 seconds of blinking invulnerability and the mob is knocked back.
- Stunned zombies are ignored by targeting. In ZTDM, darts pass through them.
- Tanks shout "TANK!" every second. When stunned, a 3-second countdown shows over the tank's head. Then it makes a short, fast lunge, and can't be stunned during it.
- ZTDM: once one team has no humans left, a boomer arrives 30 seconds later and two tanks 45 seconds after that.
- Boomers never plant within 320 px of an objective.
- Squad-mates' blasters upgrade along with yours, up to the FDL-3.
- OFDeez Nuts lasts 6 seconds.
- Paula Zean is now two rings of big butter blasts close around DDW, one second apart.
- When two or more zombies are right next to you, sock bombs land among them.
- The SUPER DART SWEEEEEEP shows a popup every run explaining it's your last chance to score.

**Still to come**
- Hold the Line in 3 zones with more cover.
- A dancing conga line.
- A Settings screen for players (control stick size, FPS counter); the current debug settings move to dev only.

## V11: clearer stages, play on as a zombie, SUPER DART SWEEP

**Stages are easier to follow**
- A briefing card opens every stage: the map, the objective and how far through the run you are.
- An objective bar with a progress line sits at the top, and squad-mates shout what to do when you're stuck.
- The top bar names the map, for example "Mall Parking Lot", instead of just "STAGE 3".
- After the boss, a STAGE CLEAR card shows the tally and the run map: ZTDM > Park War > Mall Parking Lot > Candy Cane Forest.

**Boss timing**
- The stage boss arrives at the later of two moments: the objective is done, and minute 4 (`CONFIG.story.bossMinSec`).
- Finish the objective early and you hold out against zombie waves, with a countdown to the boss.

**Tagged in a run**
- You choose CONTINUE AS ZOMBIE or RAGE QUIT.
- As a zombie, every human you tag is worth +100 (`story.score.zombieTag`).
- Your squad plays out the stage, and the run ends when it does.

**SUPER DART SWEEEEEEP**
- Every run ends with this sweep, win or lose (rage quits too). It lasts 10 seconds, with a wide pull.
- The bonus is the percentage of the map's darts you collect, capped at +15% of your score (`story.superSweep`).

**Dart sweeps**
- Blasters are put away and nobody fires.
- Anyone stunned or tagged is back up for the scramble.

**Zombie OUT state**
- When you turn, or a zombie of yours is shot, you are OUT: grey, you can't tag, and humans ignore you.
- You can move right away. Stay out of sight and far enough away for 1.5 seconds (or reach the base) to get BACK IN.

**ZTDM**
- A round runs until every human has turned or time runs out.
- The last human standing wins the round for their team. On a time-out, the team with more humans wins; a tie is a draw.
- Red and blue vests, team rings on the ground and team-coloured name tags make the sides easy to tell apart.
- Darts on the floor glint.
- A standalone match ends with a normal dart sweep.

**Characters**
- Rally, Paula Zean and OFDeez Nuts are never offered to other characters.
- New colours: Invictus is orange with light-blue sleeves, DDW is purple and orange, OFD is light blue and orange.
- Invictus's Rally is now FORM VOLTRON: the squad is pulled into a tight ring around him inside a spinning black, red, green, blue and yellow aura.
- Character and Workshop cards wrap their text on phones.

**Phones**
- The game now uses "ambient" audio, so the phone's mute switch mutes it.

**Dev mode**
- Open the game with `?dev` to get a DEV button and panel with:
  - Stage jumps, with the objective and boss of your choice.
  - Finish the objective, spawn or beat the boss.
  - Skip to the sweep, shop, next stage, super sweep or end.
  - ZTDM: win or lose the round, next round, end the match.
  - Get tagged, god mode, +5 levels, Z Creds, blasters, characters, slow-mo and fast-forward, spawns, and a reset of seen explainers.
- Dev games never post to the leaderboard or stats.
- The old Settings debug actions moved into this panel.

## V10: the run, ZTDM, scenarios, the shop, new characters and bosses

Full design notes: `docs/V10-design.md`.

- **PLAY RUN** (title screen): one run is
  1. **ZTDM** (warehouse): Red vs Blue, 10 v 10, no upgrades. Everyone goes on to stage 2; round wins and tags score points.
  2. **Park War** - Supply Run or Rescue, then a boss (John Zena or the Gingerbread Man).
  3. **Mall Parking Lot** - Escort or Hold the Line, then a boss (The Mod or the OZ).
  4. **Candy Cane Forest** - Extraction or Signal Fires, then a big boss (Zanta, The BFZ or Mall Santa). Late on it's the kitchen sink.
  A stage is cleared by beating its boss (never announced in advance). Getting tagged, or failing the objective
  ("ONE OF US! ONE OF US!"), ends the run. Level, weapons, passives, special and surviving squad carry over.
  Squads: 12, then 8, then 5. Krampus comes at most twice a stage.
- **DART SWEEP** after every stage: 10 seconds to grab darts (your squad scrambles for them too), then you empty the
  bag into the bin: 1-3 **Z Creds** (hardcore: at most 1). Each map also hides 1-2 brown chests worth 1 Cred.
- **The shop** (between stages): Antidote, Cloak, Decoy, Barricade, Rapid Fire, Sock Bundle, Dart Magnet, Riot Armor,
  Reroll Token, Martyr. 1 Cred for the first item, 2 for the second, 3 for the third. One of each. Use items with
  keys 1-5 or the slots bottom-left.
- **Score** = ZTDM round wins + tags, stages, bosses, brains. At the end it turns into banked brains. New **RUN**
  leaderboard tab (the classic boards are unchanged).
- **CLASSIC** is the old 10-minute endless game. **ZTDM** on its own: best of 3 / 5 / 7 over five maps
  (warehouse, garage, gym, playground, quad), pick a team and the OFD Meowser or Worker Seagull.
- **Characters** (playable in hardcore too, without workshop upgrades): Survivor (Second Wind = a fart that gags
  zombies), Sock Ninja (socks only, 10 of them, sock upgrades incl. Sockbreaker), Sniper, Engineer, Invictus
  (armor regrows every minute, +2 squad, RALLY), DDW (armored each stage, "Mead Squad!", Paula Zean butter bombs),
  OFD (sees specials coming, OFDeez Nuts dual blasters).
- **New bosses**: Gingerbread Man (splits 3 ways, twice), The Mod (RULE CHECK freezes anyone in his sight; "That's a
  tag!"), The OZ (one of your own squad flips their bandana; dodges darts), Mall Santa (darts bounce off his belly;
  his bell calls waves).
- Demon: one possession and it's gone, never with fewer than 2 humans. Jack asks for rum.
- **Cinematics** the first time Krampus comes and the first FINAL STAND.
- **Music**: an original heavy track for ZTDM. iPhone: sound now plays with the silent switch on (media channel).
- Settings > Run (V10): squad sizes, XP pace, ZTDM round length. Debug: unlock all stages / all characters.

## Leaderboard

Default: each device keeps its own top 10 in `localStorage`.

**Shared screen / leaderboard for the event (optional, free):** because the site has no backend, use a free Firebase Realtime Database as a tiny score store.

1. Create a Firebase project -> Build -> Realtime Database -> create database (test mode is fine for a one-off event).
2. Rules (event-only, anyone can post/read scores; tighten or delete the DB afterwards):
   ```json
   (see the full rules in EVENT.md, step 2.3: since V24 the online saves depend on them)
   ```
3. Put the database URL in `config.js`: `leaderboard.remoteUrl: 'https://YOUR-PROJECT-default-rtdb.firebaseio.com'`.
4. Every finished run is posted automatically. Open **`https://<user>.github.io/<repo>/?board`** on the projector/TV: it shows the shared top 10 and refreshes every 8 s. Players use the normal URL on their phones.

Without a remote URL, `?board` shows that device's local scores.

**Two boards:** *Upgrades* runs and *Hardcore* runs (no upgrades, no unlocks, Survivor only) are ranked separately. Use the tabs on the leaderboard screen; the `?board` projector view opens on the mode you last played.

**Shared saves:** with the same `remoteUrl`, your Brains, Workshop upgrades and unlocked characters are saved per player name at `/saves/<name>.json`, so the same name has the same progress on any device. (Anyone typing your name gets your save: fine for a club event, not for anything public.) Without a remote URL, saves stay in that browser.

## Music credits

The recorded tracks in `assets/music` come from [OpenGameArt](https://opengameart.org) and are CC0 (public domain): Heavy Battle by MintoDog, Ente Evil by TinyWorlds, Chase by Wolfgang_, Awake! by cynicmusic, Black Diamond by Joth, I Became a Zombie by megupets, Ghost Land by HydroGene, Drive by Zane Little Music. All other songs are played live by `audio.js`.
