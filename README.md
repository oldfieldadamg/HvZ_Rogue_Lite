# HvZ: Christmas Survivors

A Christmas-themed survivors rogue-lite (Vampire Survivors style) based on Humans vs. Zombies foam blaster games, made for a Nerf club event. Simple shapes for art, original names, no external assets.

**Tech:** static site (plain HTML + JS canvas). No backend, no build step, no npm. Runs on GitHub Pages.

## Play

Open `index.html`, or serve the folder (needed for nothing but convenience):

```
python -m http.server 8000     # then open http://localhost:8000
```

**Controls**
- Computer: WASD / arrows to move. Blasters fire automatically. Space or mouse click = manual shot (click aims at the cursor).
- Phone: drag anywhere to move (virtual joystick). Blasters fire automatically. FIRE button = manual shot.
- **Esc / P** or the pause button: pause menu (Resume, Settings/Debug, Restart, Quit). The game also auto-pauses when the tab is hidden.
- **M** or the speaker button: music on/off (volume in Settings). Christmas carols (Jingle Bells, We Wish You a Merry Christmas, Deck the Halls, Silent Night) are synthesized live in the browser, so no audio files; playback starts after your first tap or key press.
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
- Blasters (magazine, then reload): Jolt 1 shot / 1s -> Outlaw 5 / 1s -> Stryfe 14 / 1.5s -> FDL-3 22 / 2s -> Proton Pack 500 (yellow Rival balls) / 3s -> **MOAB** (1000-round minigun, 50 darts/s, 5s reload, offered from level 10). Stryfe/FDL-3/Proton/MOAB reload times were my picks: change them in `config.js` (`mag`, `reload`) or in the pause > Settings menu. The ammo panel at the bottom of the screen shows the magazine and animates the reload.
- Proton Pack and MOAB are manual: they never auto-fire. Aim with the mouse and hold click (or Space); on touch, the FIRE button shoots the way you are facing.
- Blasters jam now and then ("Dart jam!" / "Aww jam it!"): 3s to clear, then it has to reload. Chance per blaster is `jam` in `config.js`; `player.jamScale` scales it (0 = off).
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
| `audio.js` | Synthesized Christmas music |
| `storage.js` | localStorage saves + optional shared leaderboard |
| `settings.js` | Settings/debug screen definitions and saving |
| `main.js` | Screens and main loop |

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

## Leaderboard

Default: each device keeps its own top 10 in `localStorage`.

**Shared screen / leaderboard for the event (optional, free):** because the site has no backend, use a free Firebase Realtime Database as a tiny score store.

1. Create a Firebase project -> Build -> Realtime Database -> create database (test mode is fine for a one-off event).
2. Rules (event-only, anyone can post/read scores; tighten or delete the DB afterwards):
   ```json
   { "rules": { "scores": { ".read": true, ".write": true }, "saves": { ".read": true, ".write": true } } }
   ```
3. Put the database URL in `config.js`: `leaderboard.remoteUrl: 'https://YOUR-PROJECT-default-rtdb.firebaseio.com'`.
4. Every finished run is posted automatically. Open **`https://<user>.github.io/<repo>/?board`** on the projector/TV: it shows the shared top 10 and refreshes every 8 s. Players use the normal URL on their phones.

Without a remote URL, `?board` shows that device's local scores.

**Two boards:** *Upgrades* runs and *Hardcore* runs (no upgrades, no unlocks, Survivor only) are ranked separately. Use the tabs on the leaderboard screen; the `?board` projector view opens on the mode you last played.

**Shared saves:** with the same `remoteUrl`, your Brains, Workshop upgrades and unlocked characters are saved per player name at `/saves/<name>.json`, so the same name has the same progress on any device. (Anyone typing your name gets your save: fine for a club event, not for anything public.) Without a remote URL, saves stay in that browser.
