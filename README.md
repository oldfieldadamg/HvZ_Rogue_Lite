# HvZ Rogue Lite

A Humans vs. Zombies themed top-down arena survival rogue-lite, played in the browser.

## Concept

You're a human on a campus-style map. Zombies swarm in waves; runs last ~10-15 minutes.
Between waves you pick 1 of 3 random upgrades (Nerf blaster, sock grenades, dash, bandana armor...).
Death resets the run; a small meta-progression (unlockable starting loadouts) persists in `localStorage`.
Possible twist: getting tagged turns you into a zombie for the rest of the run.

## Stack

TypeScript + [Phaser 3](https://phaser.io/) + [Vite](https://vite.dev/) (npm).

## Run

```
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## Controls

- **WASD**: move
- **Hold mouse**: shoot toward the cursor
- **R**: restart after game over

## Status

Prototype: movement, one zombie type, basic ranged attack, wave counter, game over and restart.
Not yet built: upgrades between waves, meta-progression, campus map, more enemy types.
