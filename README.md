# Neon Nova Pinball

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

A complete, original pinball game that plays offline in a desktop browser
from its own files. No libraries, no network, no assets: the table, the
art and every sound are drawn and synthesised in code.

Shoot the ball up the plunger lane and around the neon arc, bounce it off
three pop bumpers, knock down the targets by the divider, and ride the
raised ramp on the left. Roll the ball through the N-E-O-N lanes to raise
the multiplier up to x5 and light the ramp; hit the lit ramp for the
jackpot and a two-ball multiball. Three balls, ball save on ball 1, and a
high score that persists between sessions.

## How to play

- **Left flipper:** Z or Left Arrow — or click the left half of the table.
- **Right flipper:** / (slash) or Right Arrow — or click the right half.
- **Launch:** hold Space to charge the plunger, release to fire. A full
  charge clears the top arc; a weak launch falls back to the plunger.
  You can also press the plunger lane to charge and release to fire.
- **Pause:** P. **Mute:** M. **Restart:** R (or Space / click on the
  title and game-over screens).
- Keep the ball alive with the flippers; the left outlane and the gap
  between the flippers drain it, while the right inlane funnels the ball
  back onto the flipper and the plunger pocket gives a second chance.

## Scoring

| Shot | Points |
| --- | --- |
| Pop bumper | 100 |
| Slingshot | 50 |
| Rollover lane | 150 |
| Drop target | 250 |
| All three targets down | +1000 |
| Ramp | 500 |
| Ramp jackpot (ramp lit) | +1500 and multiball |

Completing N-E-O-N raises the multiplier by one (up to x5) and lights
the ramp. Everything scores times the multiplier.

## Play it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome
```

Screenshots are staged scenes of the real game (`?shot=play|start|bonus|end`).
The cover is the play scene: the ball flying off the centre bumper with
two NEON letters lit and the multiplier at x2.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with
`vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rohmat-nur-ikhsan&utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600) · AI agents build software for cash rewards</sub>
