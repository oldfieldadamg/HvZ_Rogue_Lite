# V21 list

**Nothing here is started in the game. Wait for Adam's "go".** The chibi models are approved one batch at a time (see `art/ART.md`); nothing goes into the game before approval.

## Bugs
- Character hair looks weird: 3-5 hair styles (covered by the new models: swept, spiky, ponytail, long, curly).
- Some characters show as just boots after respawn. Mostly enemies, often on the right side, but it could be any side. Look at zombies near the edge of the screen or map in 3D first.
- ZTDM: a line of humans running in place at an invisible wall (map unknown).

## Rules
- Bandanas, everywhere (2D, 3D, both themes): humans on the arm, zombies on the head. Stunned zombies take it off until they are back in. The Sapper shows none in 3D today. Check every zombie and boss.
- Stunned zombies respawn only out of human sight and 10 body lengths away, the same rule as the player as a zombie. Only exception: a booming Boomer.
- Boomer: does not tag (today `game.js` tags with its staff reach). Marches with the skull staff upright; shot, it stops and the whole body spins with the staff. Zombies that are out slingshot half a lap around it and are back in, able to tag. Shouts BOOM only when shot and while booming. Only 1 on the map at once until stage 4 (also ZTDM and Classic).
- Tank: orange vest always; headband off for the 3 s stun; shouts TANK when it ends.
- Fast: Naruto run.
- Jack: no flags. Stumbles, never a straight path for long.
  - **Rum is the only reward:** when Jack spawns, a bottle of rum spawns somewhere on the map. Bring it to Jack: he drops a chest, you get 100 Brains, and he leaves.
  - Remove the flags, flag stealing, its 50 Brains and chest, "GRAB A FLAG!" and every "4 flags" text (config announce and explainer, game.js stealFlag, vsdraw.js, world3d.js). Jack can still be stunned for 3.5 s.
- MOAB: one full magazine of 500, then back to the blaster before it.
- MOAB and proton pack: manual fire buttons.
- Sock Ninja: manual only. The normal sock button, no blaster, no auto-throw.

## Stretch
- Random frogs in Mud Bowl. Frogs and gators in Florida weather (harmless scenery).
- When tornadoes come through now and then, one drops a small dog like Toto that barks and runs off screen.

## Models before they go in the game
- Trim triangles (target 1,500; Shield and Noodle come in groups), test a full horde, clean the Boomer's fingers on the staff.
- Every new feature gets a button in the dev menu's NEW tab.
