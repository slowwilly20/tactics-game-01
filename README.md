# Gong Penjaga — Guardians of the Village Gate

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/slowwilly20/tactics-game-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/slowwilly20/tactics-game-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop
browser from its own files. Four village guardians — Barongan the lion mask,
Sari the fan dancer, Ki Dalang the puppet master, and Wira the gong keeper —
hold a split gate at dusk against six spirits out of the rice fields: Buto Ijo,
Genderuwo, Kuntilanak, Leak, Pocong, and Tuyul.

## The idea: gamelan tempo

Every round the beat advances — **Kenong**, then **Kempul**, then the great
**GONG**. Guardians whose instrument sounds strike harder that round; on the
gong round everyone gains damage and movement. The spirits never hear the
music. Timing your push to the beat is the whole game.

## The ground matters

- **Sawah** (flooded rice field): slow to cross, blunts melee.
- **Pematang** (dry dike path): fast, +1 damage from high dry ground.
- **Beringin shade**: cover, −2 damage taken.
- **Stone**: impassable, blocks ranged sight lines.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

Mouse or keyboard (arrows/WASD + Enter, 1/2/3 for Move/Attack/Special,
Space to wait, H for help, M for sound, R to restart). Each guardian moves,
then attacks or uses a special: Barongan's gate-shaking roar, Sari's fan
cyclone, Ki Dalang's leaping shadow puppet, Wira's healing gong. Defeat all
six spirits before the last guardian falls; earn up to three stars.

Sound is synthesized live (WebAudio metallophones and gong) — no audio files,
no network requests, no libraries. All art is procedural canvas drawing.

## Layout

- `game/` — the playable static game (`index.html` + ES modules in `src/`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (`?shot=play|start|end` scenes
  play real turns through the same rules engine)
- `serve.ts` — tiny local static server for play-testing

MIT licensed. Built for the make.fun turn-based tactics bounty.
