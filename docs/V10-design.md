# V10 design (in refinement, not built yet)

Decisions from the design talk, 2026-12-17. Nothing here is implemented until the user says go.

## Run structure
- A run is 4 stages back to back; dying always restarts at stage 1.
- Stage 1 is a ZTDM match (pure PvP, no upgrades). Everyone reaches stage 2; ZTDM points add to the run score.
- Stages 2-4 are HvZ survival scenarios, about 5 min each, so a full run is about 20 min.
- Upgrades carry across stages. Far fewer level-ups than now (aim: a few per stage).
- Tuned so a first run basically can't reach the end (typical rogue-lite). Score is attrition based.
- Permanent meta progression between runs: at the end of a run, points convert to brains, and brains buy permanent upgrades.
- Visible pause button on mobile (resume / quit).
- Hardcore (limited ammo) is a run-wide setting, applies to every stage including ZTDM.
- Existing timeline content (sapper, demon, Jack, bosses, Krampus, sprint bursts) has to be spread across stages 2-4.
- Turning in stages 2-4 ends the run, followed by a satisfying score tally screen.
- Stage 2 is tuned as the real first stage of the run; ZTDM is a fun intro and perk.
- Specials: ready from the start of each stage on their normal cooldown; gold stars level them up.
- Squad: the run starts with a big squad (10-15, tunable in debug; difficulty settings maybe later); each later stage refills to a smaller number. Krampus skips his cutscene if only one squad-mate is left.
- Leaderboard: wiped for the new run score (ZTDM points + brains + stages + bosses).
- Endless "Classic" single-map mode stays, with all current features. Unlock-all only in dev debug options.

## ZTDM (Zombie Team Death Match)
- Red vs Blue, 10 v 10. Player picks a team and keeps it for the whole match.
- Humans wear the team bandana on one arm; zombies wear theirs on the head.
- Human team spawns on opposite sides; zombies have their own spawn.
- A human shot by an enemy human turns zombie. No friendly fire. Socks also tag humans.
- Zombies are all one team no matter which side they started on; they tag any human.
- Turned player plays as a zombie; standard zombie respawn rules when shot by a human.
- Round target 5 min. Turned zombies sometimes get noodles and shields from 3:00; a tank and a boomer spawn at 3:30.
- Round ends when zombies tag every human, or when time runs out (surviving human team wins the round). If both teams have humans left, the team with more wins; a tie goes to an awfuls tiebreaker.
- Human darts stun zombies, as in the main game.
- NPC humans throw socks too, but fewer and less often than the player.
- Match: rounds 1-2 normal; if 1-1, round 3 is announced as an AWFULS tiebreaker (everyone gets a Jolt). Only 2 rounds if one team wins both.
- Score: round wins; points go into the overall run score.
- No upgrades, no power-ups during ZTDM.
- Characters play fully in ZTDM, specials included (chosen for chaos). NPCs on both teams are a random mix of characters. In an awfuls tiebreaker everyone has a Jolt and no specials.
- Human AI: competitive and smart.
- Music: upbeat, heavy, driving (Doom-slayer spirit), original synth track.
- Blaster classes (choose before the match, same reload time):
  - OFD Meowser (flywheel): small Mauser-shaped pistol, 22-round mag, faster fire, more spread, shorter range.
  - Worker Seagull (springer): purple mid-length carbine, 22-round mag, slower fire, more accurate, longer range.
- Also a standalone game type from the menu: best of 3 / 5 / 7, starting with 5 ZTDM maps. No awfuls rounds in standalone, all normal.
- Maps: warehouse (crates, big tires, an old car or two), parking garage, school gym, park playground, campus quad.

## Dart sweep and Z Creds
- After the ZTDM match and after every later stage: "DART SWEEP!" is yelled, big 10 s timer, scramble to collect darts. NPCs scramble too.
- End animation: the player empties a quart zip-lock bag of darts into a bin; darts convert to Z Creds.
- Brains are an in-run pickup for humans and zombies alike and count toward the run score (no gold coins). At the end of a run the score converts to banked brains for permanent upgrades.
- Z Creds come only from the dart sweep, plus 1-2 hidden brown treasure chests per map holding 1 Cred each.
- Target 1-3 Creds per sweep, normal mode, in every stage (regression test: later stages must not allow ~10).
- Hardcore: much harder, about 1 Cred max per stage.
- Creds can be saved. They are run-only, not permanent.

## Shop
- Motto: "Pick up your darts, get a cred! Useful if you're alive or dead!"
- Between stages. A selection of one-use power-ups, not permanent character upgrades.
- You can't hold more than one of the same item.
- Items last until used.
- Shop is for humans only for now (zombie items saved for a later "zombie mode").
- Items:
  - Antidote: you don't turn on one tag.
  - Cloak: existing effect, renamed Cloak, explanation without glow-stick mention. Auto-fire pauses while cloaked; the player must fire manually to start shooting again. Breaks on firing, throwing a sock or using a special (walking over pickups does not). 30 s countdown as a backstop.
  - Decoy: drops a cardboard cutout of you; zombies go after it for 10 s.
  - Barricade: drops a stack of crates that blocks zombies for 20 s.
  - Rapid Fire: double fire rate for 10 s.
  - Sock Bundle: +2 socks above the normal 3, until thrown.
  - Dart Magnet: pulls in every dart on the map at once.
  - Riot Armor: blocks one hit from a special (Tank swipe, Boomer, Noodles).
  - Reroll Token: reroll one level-up choice.
  - Martyr: on the tag that would turn you, yell "MARTYR!" and get a 15 s rampage; you can't be tagged and can tag as many zombies as rules normally allow, then you turn.
- Prices: 1 item = 1 Cred, 2 different items = 3, 3 items = 6 (each extra item costs one more than the last).

## Cinematics
- Each cutscene type plays only the first time it happens in a run.
- NPC FINAL STAND: a cut-off squad-mate about to be tagged yells "FINAL STAND!!"; brief freeze and zoom on them, then resume. Tiny boost or spin-and-shoot animation, but they generally still get tagged. At most about once a minute.
- Krampus: cutscene freeze and zoom. Only Krampus and the taken NPC move; everyone else turns to watch; resume once he leaves. Keep planned dialogue. Twice per stage, stages 2-4. Never endangers the player's run.

## Special infected rollout (run mode)
- Stage 2: fast, noodle, spitter. Stage 3: shield, sapper, boomer, tank, sprint bursts. Stage 4: everything, piling on later in the stage (kitchen sink), plus demon and Jack.
- Demon leaves after a single possession, and never spawns with fewer than 2 humans.
- Jack mumbles: "Where is the rum?", "Have any rum?" and similar.
- Stage 2 map renamed "Park War" with park dressing (gazebo, playground, picnic tables).
- The OZ is always one of your real squad-mates, so you lose them when it turns.
- Scenario/boss list approved as drafted for testing.

## Release
- Everything ships together as one release (V10), not split.

## Stages 2-4 (scenarios and bosses)
- Maps: stage 2 Snowy Backyard (maybe renamed "Park War"), stage 3 Mall Parking Lot, stage 4 Candy Cane Forest. Every map needs reasonable cover.
- Squad shrinks stage by stage to simulate a multi-day HvZ game's attrition (e.g. 12 / 8 / 5, debug-tunable).
- Fixed map order for fair leaderboard runs.
- A stage is a map + a scenario + a boss. The stage is only cleared by beating the boss.
- Failing the scenario (e.g. the VIP gets tagged) fails the stage; the squad rallies round the tagged VIP chanting "One of Us!".
- Completing the scenario summons the boss; 5 min is the target pace, not a hard stop.
- Bosses per stage drawn Binding of Isaac style: each map has its own small pool (signature boss + 1-2 shared), not revealed in advance.
- Final stage ends with a random big boss.
- Krampus cutscene twice per stage.

## Characters (draft lineup, awaiting user check)
Unlocked with brains. Debug setting toggle makes all characters available this release.
- Survivor (free): Second Wind is now a fart. Refills stamina; zombies in a decent radius are stunned, comment ("who cut the cheese?", "that's disgusting") and walk away. No shove, no invulnerability.
- Sock Ninja (250): socks only, no blasters; blaster upgrades never offered. Starts with 10 recoverable socks. Sock Storm socks vanish and don't use up the 10. Needs sock upgrades in the pool: carry more socks (quantity), bigger stun radius, longer stun, faster throw, bounce to a second zombie, and "Sockbreaker" (socks fly back to you, Stormbreaker pun). Shop hides Rapid Fire and Dart Magnet for him. Hardcore: he picks up socks only, never darts.
- Sniper (400): unchanged.
- Engineer (400): unchanged except no starting armor. Keeps Gift Barricade (shop Barricade item stays too).
- Invictus (1000, club special): body armor that regenerates every minute; +50% magazine (Jolt holds 2); special Rally (squad sprints to you and fires faster for 6 s), shout "READY TO FORM VOLTRON!"; starts with +2 squad-mates.
- DDW (1000, club special): heavy (slower, tougher); starts each stage with armor, no regen. Special "PAULA ZEAN!": 360-degree spray of 8 sticks of butter that act like sock bombs. All DDW sock bombs look like sticks of butter. Slower sprint that runs out sooner; shouts "Mead Squad!" when sprinting.
- OFD (1000, club special): faster movement. Special "OFDeez NUTS!": dual-wields 2 high fire-rate blasters for 3 s, unlimited ammo. Sees specials on the minimap.
- Special shouts (VOLTRON, PAULA ZEAN, OFDeez NUTS) play every time the special is used.
- Club special costs are in brains.
- Shop: Second Wind removed from the shop (it's the Survivor's special).

## Later ideas (not V10)
- HvZ archetype characters: Squad Leader, Heavy, Scout, Medic, Veteran, Rookie.
- Tree-style stage progression where players choose their path (like a branching map).
- Zombie mode: start as a zombie and upgrade your zombie, with its own items.
- Daily seeded run, leaderboard protection rules, tutorial pacing, Weeping Angel (pinned earlier).

## Music bug
- On iOS there was no sound at all (music or effects). Suspects: iPhone silent switch muting WebAudio, a saved mute setting, or the audio context not resuming. Needs a fix and a real iPhone check.
