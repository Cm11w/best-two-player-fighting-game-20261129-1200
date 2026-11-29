# Ember Clash — a two-player fighting game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Cm11w/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Cm11w/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

**Ember Clash** is a complete, original two-player fighting game that plays
offline in a desktop browser from static files — no network, no build step.
Two fighters share one screen on a sunset cliff: **Ember**, the quick falcon
of the cinders, against **Tide**, the heavy brawler of the deep. Best of
three rounds, 60 seconds on the clock, first to two rounds takes the match.

## How to play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). Click **VS CPU** or **2 PLAYERS** on the title
screen, or press `1` / `2`.

| | Player 1 — Ember | Player 2 — Tide |
|---|---|---|
| Move | `A` / `D` | `←` / `→` |
| Jump | `W` | `↑` |
| Crouch | `S` | `↓` |
| Jab (fast, short) | `F` | `J` |
| Kick (slower, longer) | `G` | `K` |
| Sweep (crouch + kick, knocks down) | `S`+`G` | `↓`+`K` |
| Special (costs 50 meter) | `H` | `L` |
| Taunt (builds meter) | `T` | `'` |
| Block | hold `A` (away) | hold `←` (away) |

A sweep is low: only a crouch-block (hold away + down) stops it. Landing
hits builds the special meter; at 50 or more, the special throws a
projectile across the arena. `P` pauses, `M` mutes, `R` rematches.

## What is in the game

- **Complete fight**: health bars, round pips, 60-second timer, best-of-3
  rounds, a round that ends with a winner (K.O., timeout or draw replay).
- **Depth**: four moves per fighter with distinct reach, startup and
  recovery; blocking with chip damage; sweeps that beat standing guards;
  a meter-fed projectile; knockdowns; taunts.
- **Feel**: hitstop that freezes the action on every connect, hit sparks,
  screen shake, K.O. slow motion, and synthesized sound effects (Web Audio,
  no audio files).
- **Look**: two fighters distinct in silhouette and colour, a parallax
  sunset-cliff stage with torches and a crowd, drawn entirely in code —
  no image, font or sound files, nothing loaded over the network.
- **Structure**: the source is split by job — `config.js` (tuning),
  `fighter.js` (state machine), `combat.js` (hits and projectiles),
  `stage.js` (arena), `render.js` (drawing and HUD), `ai.js` (the computer
  opponent), `input.js`, `audio.js`, `rng.js`, `shots.js` (staged
  screenshots), `main.js` (loop and round flow).

## Screenshots

`1-cover.jpg` is the cover: Ember's Cinder Bolt meeting Tide's guard
mid-fight. `2-title.jpg` is the title screen, `3-block.jpg` a blocked kick,
`4-ko.jpg` the K.O. that ends a round. Every screenshot is a real render of
the game's own code, staged deterministically with `?shot=…&seed=1`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the kit's vendored
`vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for the make.fun bounty
[best-two-player-fighting-game-20261129-1200](https://make.fun/c/best-two-player-fighting-game-20261129-1200).
Original work, MIT licensed.
