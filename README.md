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
- Debug (desktop only): `]` skips 1 minute, `L` forces a level-up.

## The run (10 minutes)

1. **Phase 1 - human.** Survive growing zombie hordes in a large fenced arena full of trees, snowmen, gift stacks and candy-cane fences (scrolls with you; minimap top right). Shot zombies drop XP and respawn after 5 s. Level up -> pick 1 of 3 upgrades.
2. **One tag turns you into a zombie.** Antidote (+1 tag) and Body Armor (+1 tag) stack, up to 3 tags total. Shield power-up = temporary invulnerability.
3. **Phase 2 - zombie.** For the rest of the 10 minutes, hunt computer-controlled human survivors (they flee and shoot back; if they shoot you down you respawn after 5 s). They respawn too.
4. **Zanta** (zombie Santa) arrives at minute 8. Darts and canes wear his health bar down; sock grenades stun him. He ignores armor/antidote. If you are still a human at 10:00 the run goes into **overtime** until Zanta is dead (humans win) or he tags you.
5. **Win:** be a human at 10:00 with Zanta defeated = "HUMANS WIN". Otherwise "ZOMBIES WIN".

**Score** = time survived as a human (best time is saved in your browser; tags as a zombie are shown as a tie-break/extra).

**Content**
- Blasters (upgrade in order): Jolt -> Dart Zone Outlaw -> Stryfe -> FDL-3 -> Proton Pack
- Other weapons: Sock Grenade (lobbed AoE + stun), Candy Cane (spinning melee) - both level up
- Present drops (random): speed boost, rapid fire, shield, antidote, body armor, cloak
- **Cloak** (blue glow stick): zombies and Zanta ignore you and *all auto-fire stops* until you fire manually, which reveals you.
- Zombies: basic, fast, tank

## Tuning / adding your club's rules

Everything lives in [`config.js`](config.js): weapons, zombie stats and spawn mix, upgrade weights, Zanta, timing (run length, Zanta arrival, respawn delays), arena size and seed, XP curve, theme colors. No code changes needed for balance edits.

## Files

| File | Purpose |
|---|---|
| `index.html` | Canvas + script tags |
| `config.js` | All tunable values |
| `game.js` | Game rules and simulation (no DOM) |
| `render.js` | Drawing and HUD |
| `input.js` | Keyboard, mouse, touch |
| `storage.js` | localStorage saves + optional shared leaderboard |
| `main.js` | Screens and main loop |

## Deploy to GitHub Pages

Push to GitHub, then Settings -> Pages -> "Deploy from a branch" -> `main` / root. The game is at `https://<user>.github.io/<repo>/`.

## Leaderboard

Default: each device keeps its own top 10 in `localStorage`.

**Shared screen / leaderboard for the event (optional, free):** because the site has no backend, use a free Firebase Realtime Database as a tiny score store.

1. Create a Firebase project -> Build -> Realtime Database -> create database (test mode is fine for a one-off event).
2. Rules (event-only, anyone can post/read scores; tighten or delete the DB afterwards):
   ```json
   { "rules": { "scores": { ".read": true, ".write": true } } }
   ```
3. Put the database URL in `config.js`: `leaderboard.remoteUrl: 'https://YOUR-PROJECT-default-rtdb.firebaseio.com'`.
4. Every finished run is posted automatically. Open **`https://<user>.github.io/<repo>/?board`** on the projector/TV: it shows the shared top 10 and refreshes every 8 s. Players use the normal URL on their phones.

Without a remote URL, `?board` shows that device's local scores.
