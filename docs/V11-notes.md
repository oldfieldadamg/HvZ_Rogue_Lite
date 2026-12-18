# V11 brainstorm (playtest notes, nothing built yet)

Recorded 2026-12-17. Every item below is decided unless marked OPEN.

## Run and stages
1. **Boss timing.** The boss comes at the LATER of: the objective done, and minute 4 (main waves survived). After a quick
   objective: "Survive until the boss arrives" with a countdown. (Fixes the Gingerbread Man spawning 1 min in after a rescue.)
2. **Run stalled with no boss for 6 min** (PLAY RUN). Treat it as a bug: check every objective can actually be finished,
   and add a test that plays stages 2-4 to the end. No fallback boss timer; item 3 should prevent it.
3. **A much clearer objective:**
   - A briefing card at stage start (objective, one-line goal, picture).
   - A persistent objective bar with progress ("Crates 1/3", "Hold 1:20 / 3:00").
   - An edge arrow and a minimap marker on the current target.
   - Step callouts ("Barricade down! Now get them to the exit") and squad hints.
4. **Keep playing after you turn.** When you're tagged in a run: **CONTINUE AS ZOMBIE** or **RAGE QUIT**.
   - Zombie points come from tagging humans, worth clearly more than a human stunning a zombie.
   - Your squad keeps playing the objective and boss without you. The run ends at the end of that stage (last human
     turned, or the squad beats the boss). No next stage.
5. **SUPER DART SWEEEEEEP** at the very end of every run, win or lose, whether or not you continued as a zombie.
   - About 10 s with a wide pull radius; darts become points.
   - **Scoring (user, relayed from the main session):** the bonus is the percentage of the map's darts you collect.
     Pick up 15% of the darts on the map and the final score goes up 15%. This replaces the "share of the score
     per dart, hard-capped" idea.
   - **Decided: capped.** Bonus = the percentage of the map's darts collected, capped at +15%. The user expects players to
     reach only about 15-20% of the map in 10 s anyway, so the cap is a safety net. Dart density varies (darts pile up
     where the fights were), and a high pile next to the player could otherwise give a big bonus. Show it as
     "23% of darts collected -> +15% (max)". Tune the cap in Settings; 20% is the fallback if 15% feels stingy.
   - Points only, no Z Creds.

15. **STAGE CLEAR screen between maps,** so it's obvious each stage is a new map. After the boss falls:
    "STAGE CLEAR!" with that stage's tally (objective, boss, tags, creds), then the sweep, bag and shop, then a
    "NEXT: Mall Parking Lot - Escort" card (map name, a small preview or icon, the objective name) before the new
    map loads. Include a run progress strip (ZTDM > Park War > Mall Parking Lot > Candy Cane Forest) with the
    current stage lit. The top bar shows the map name, not just "STAGE 3".

## Testing
16. **Dev mode for skipping levels and testing.** **Decided:** turned on only by a special link,
    https://oldfieldadamg.github.io/HvZ_Rogue_Lite/?dev, and off for normal players. Dev runs never post to the shared leaderboard or stats.
    A small DEV button in-game opens a panel with:
    - Jump to stage: ZTDM / Park War / Mall Parking Lot / Candy Cane Forest, with a chosen objective and boss.
    - Finish objective now / Spawn the boss now / Beat the boss now (straight to STAGE CLEAR).
    - Skip to: dart sweep, bag, shop, NEXT card, SUPER DART SWEEEEEEP, run end.
    - ZTDM: win or lose the round, jump to the next round, end the match.
    - Get tagged now (tests CONTINUE AS ZOMBIE / RAGE QUIT and the "out" state).
    - God mode, +5 levels, +5 Z Creds, pick any character or blaster, summon Krampus, slow-mo or fast-forward.
    - Reset "seen" flags (intros, cutscenes, What's New).
    V10 already has some of this in Settings > Debug actions (finish objective, Krampus, +5 creds); it moves into
    the new panel.

## Dart sweeps (all of them)
6. No blasters out and no firing for anyone, and nobody is stunned or see-through during any sweep.

## ZTDM
7. **Round end.** A round keeps going until the last human is turned, or time runs out. Turned players keep playing as
   zombies. The last human standing wins it for their team. On a time-out, the team with more humans left wins (equal = draw).
   (V10 wrongly ends the round as soon as one team is all zombies.)
8. **Darts on the ground** must be clearly visible on the ZTDM maps.
9. **End of a standalone ZTDM match:** a normal dart sweep (no wide pull).

## Playing as a zombie
10. **Make "not respawned yet" obvious.** No freeze after you turn or after a stun. You move right away, but you're clearly
    OUT (greyed out or see-through, can't tag, ignored by everyone). On screen: "OUT - get behind cover to respawn" /
    "A human can see you" / "Respawning 3..2..1", plus the BASE countdown. Respawn follows the V9 rule (out of sight and
    10+ body lengths away, or BASE), then you pop back in full colour with "BACK IN!". First check what V10 really does after a stun.

17. **Make the ZTDM teams more obvious.** Red vs Blue is hard to tell apart. Ideas:
    - A team-coloured head bandana (the user's suggestion). The catch: in this game (and in HvZ) a head bandana
      means ZOMBIE. If team humans wear one on the head, a red human and a zombie can look alike. Options: a team
      HEADBAND (thin band round the forehead, not the full bandana) while zombies keep the full head bandana; or
      team-coloured shirts/vests.
    - Team-coloured name pills and a coloured ground ring under each player.
    - Turned players keep a small team-coloured mark (e.g. a wristband) so you can see which side they came from.
    - Your own team gets a bright outline; the minimap already uses team colours.
    - **Decided:** team-coloured VESTS (red / blue) over the shirt in ZTDM, the main team marker. Zombies keep the
      head bandana, and turned players keep their vest (dimmed) so you can still see which side they came from. Add
      the coloured name pills, ground ring and own-team outline on top.

## Characters
11. **Exclusive specials:** RALLY (Invictus), Paula Zean butter bombs (DDW) and OFDeez Nuts dual blasters (OFD) belong to
    their character only.
12. **Colours:** Invictus mainly orange with some light blue; DDW mainly purple with some orange; OFD mainly light blue
    with some orange. Invictus's bandana arm gets a light blue sleeve so the orange arm bandana still shows.
13. **Character screen on phones:** the text runs off the cards and under SELECT. Wrap the text (or move the button
    below it on narrow screens), let cards grow, and check the Workshop for the same problem. Reword
    "Signature special (find a gold star)" to e.g. "Special: Rally - ...".

## Sound
14. **The phone's mute switch mutes the game.** Switch from the V10 'playback' audio session to 'ambient' and drop the
    silent looping `<audio>`, but keep the unlock that fixed "no sound at all" on iPhone.

More to come.

## Voice lines
18. **Voice-line sheet:** Google Sheet "HvZ Christmas Survivors - Voice Lines" (in the user's Drive), with every in-game line
    (198 when it was made). The user adds rows marked New, Change or Cut. At build time, import those rows into config.js
    and wire up any new speakers or moments.
19. **Invictus RALLY = "Form Voltron".** On "READY TO FORM VOLTRON!" the squad is pulled toward him like a magnet and forms up
    tight around him (a ring formation), with a 5-colour Voltron aura (black, red, green, blue, yellow lions) spinning round
    him for the rally's length.

## Built (V11)
All 19 items above are in, except the voice-line sheet import (item 18, a later build).
Tuning knobs: CONFIG.story.bossMinSec (240), holdoutEvery / holdoutN, hintEvery, superSweep { sec 10, magnetMult 2.5, capPct 15 },
score.zombieTag (100), CONFIG.player.respawnHideSec (1.5), CONFIG.specials.exclusive.
Tests: node tests/v11.js (a bot plays every objective to completion; boss timing; continue as zombie; super sweep cap;
no firing in sweeps; OUT -> BACK IN; ZTDM last human standing; exclusive specials; Voltron ring).
