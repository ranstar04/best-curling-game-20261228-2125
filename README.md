# Button & Brush — Championship Curling

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ranstar04/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ranstar04/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser: you skip **Ember** against Vera
Frost and **Glacier** over 4, 6 or 8 ends, eight stones a side each end.

- **Real sheet physics** — pebbled-ice friction, rotation curl that grows
  as the stone slows, and elastic stone-on-stone takeouts, hit-and-rolls
  and freezes.
- **Sweeping that matters** — hold the mouse or SPACE and the brushes
  polish a visible trail, carrying the stone farther and straighter.
- **The whole sport** — hammer and last-stone advantage, free-guard-zone,
  hog-line violations, guards, draws, peels, blank ends, extra end if tied,
  and scoring by the stones closest to the button.
- **A skip who reads the house** — Vera ghost-runs candidate shots through
  the same physics and plays the line that leaves her counting, at three
  difficulties.
- **Aim you can trust** — a dotted prediction of the curling path and where
  the stone would rest, a weight meter marked Guard / Draw / House /
  Takeout, and in-turn / out-turn spin.
- **Synthesised sound** — granite rumble, brush swish, stone clack, end
  chime. No audio files, no network, no build step.

## Play

Serve the `game/` folder with any static server and open `index.html` in a
desktop browser, for example:

```sh
npx serve game
```

Mouse aims, wheel or ↑/↓ sets weight, A/D sets spin, SPACE or click
throws, hold mouse or SPACE to sweep, M toggles sound, R restarts.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and ES modules
  under `game/src/` (`sheet`, `physics`, `match`, `ai`, `render`, `audio`,
  `main`), one job each.
- `screenshots/` — renders of the game itself.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with
  `vendor/makefun-game.ts`.
