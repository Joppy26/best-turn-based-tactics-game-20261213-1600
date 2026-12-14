# Ember Banner — best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Joppy26/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Joppy26/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ember Banner — Tactics of the Ashen Vale** is a complete turn-based tactics battle on one hand-drawn map. Vex the Ashen Warden has seized the fort above the River Sarn and his nine raiders hold the only stone bridge; Captain Sera leads six of the Ember Banner — a cavalier, an archer, a pyromancer, a cleric and a winged skyrider — across the vale to rout them before turn 15 ends. Every unit shows its blue movement range and red attack range before it moves, every strike is forecast (damage, hit, crit, counter) before it lands, and the raiders answer in their own animated phase: they hunt the wounded, gang up on Sera, refuse suicidal counters and hold the fort's cover.

Entered in the make.fun competition: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Static files only, no build step, no network: `game/index.html` plus ES modules under `game/src/`. Add `?seed=N` for a reproducible battle (hit rolls, crits, level-ups and enemy tie-breaks all draw from one seeded stream).

## Controls

- **Click a unit** (or move the cursor and press Enter): blue tiles are where it can move, red tiles where it can strike after moving; a dashed line previews the path.
- **Move, then act:** Attack, Heal or Wait from the command panel (keys **A** / **H** / **W**), with an undo-move option. Hover a target to read the forecast, click to commit.
- **Hover a raider** to preview the ground it threatens next phase.
- **E** ends the turn, **Tab** jumps to the next unit that can act, **Esc** steps back, **H** help, **M** mute, arrows/WASD move the cursor, **R** refights after victory or defeat.

## The battle

- **Six classes, nine raiders.** Sera the captain must survive. Bram the cavalier charges 7 tiles but cannot enter crags; Wren shoots from exactly 2 tiles and cannot counter up close; Odile's fire ignores armor and bites resistance; Miren mends an adjacent ally for 14 HP; Tova flies over river and crag but takes no cover. Opposite them: raiders, bowmen covering the bridge, a gloam hexer, pike lancers, and Vex on his fort.
- **Terrain is tactics.** Pinewood (+2 DEF, +20 avoid), crags and the fort (+3 DEF), the village and fort mend their occupant each phase, the river is impassable except at the bridge — or on wings.
- **Combat with teeth.** Damage is ATK − DEF/RES − cover; a speed lead of 4+ strikes twice; criticals deal triple; defenders counter when the attacker is in their range. Kills earn experience and level-ups raise stats mid-battle.
- **An enemy that thinks.** Each raider scores every reachable attack by expected damage, kill value, counter risk and cover, advances on the nearest foe when it cannot strike, and the Warden holds his fort until you come in reach.
- **It ends.** Rout all nine raiders for victory and an S/A/B/C battle rank; lose if Sera falls or turn 15 runs out. Title, help, phase banners, battle log, synthesized WebAudio music and effects (no audio files) throughout.

## Screenshots

Deterministic scenes of the real game (`shots.json`): `?shot=title` (the banner raised over the vale), `?shot=battle` (Bram's movement and attack ranges with a damage forecast on Garrick), `?shot=enemy` (the raider phase, a gloam bolt mid-flight), `?shot=victory` (the fort taken, rank S).

## Layout

- `game/src/main.js` — boot, input, animation queue, turn flow, screenshot staging
- `game/src/engine.js` — rules: movement ranges, forecasts, combat, experience, enemy AI
- `game/src/data.js` — terrain, classes, the Ashen Vale map, both rosters
- `game/src/art.js` — every tile and unit drawn as canvas paths, no image files
- `game/src/render.js` — top bar, command panel, forecast, overlays, banners
- `game/src/audio.js`, `game/src/rng.js` — synthesized sound, seeded RNG
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

---
<sub>Entered on [make.fun](https://make.fun/?ref=cdbpxsta&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
