# V12 notes (from the user, 2026-12-18)

## Fixes
1. Music sometimes glitches, changes pace, and stops working.
2. ZTDM bug: NPCs keep re-tagging an already stunned zombie and corner it. Stunned zombies become invisible to all targeting logic (players and NPCs).
3. Player can get stuck in big zombie mobs: after a saved tag (antidote, body armor, riot armor, etc.), 3 s of blinking invulnerability to get out.
4. Leaderboard didn't reset for V11: each version starts a fresh board.
5. Unlocks: event / full-unlock (`?event`, dev) unlocks leaked into the normal game. Normal progression only keeps real unlocks; the dev "all characters" must never touch normal saves, and the normal game has no access to it.

## Run / objectives
6. Hold the Line: 3 zones in a row, 30-45 s each, with more cover around each zone (gives the sapper something to remove).
7. Boomers can't explode too close to an objective.
8. SUPER DART SWEEEEEEP popup: explains it's the last chance to score points in the run.

## ZTDM
9. When one team has no humans left: a boomer 30 s later, then 2 tanks 45 s after that.

## Enemies
10. Tank: shouts "TANK" every 1 s. When tagged: a 3 s stun timer over its head, then a very short lunge right after, during which it can't be stunned.
11. Conga line zombies: a real line that snakes around the map once, bobbing as they dance.

## Characters / combat
12. Squad-mates' blasters upgrade along with yours, but their path stops at the FDL-3.
13. OFD special (OFDeez Nuts): 6 s.
14. DDW special (Paula Zean): 2 butter blasts 1 s apart, bigger than a sock bomb blast, closer to the player.
15. Sock bombs land closer to the player when zombies are close.

## Menus / UI
16. Classic: picking Classic opens the map screen (unlocked maps), so the title screen isn't busy.
17. Rename "Workshop" to "Upgrades".
18. Rename "Play Run" (new name: OPEN).
19. Home-screen web app shortcut on phones (Add to Home Screen prompt / how-to).
20. Settings/debug menu becomes dev-only (`?dev`). The normal Settings button gets performance and HUD options only (stick size, FPS counter, low effects, etc.), nothing that gives an advantage.

## Open questions
- 18: what should Play Run be called?
- 4: wipe = hide older versions' scores on the board (no deletes), or actually delete the old Firebase scores?
