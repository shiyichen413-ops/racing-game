# racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/shiyichen413-ops/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/shiyichen413-ops/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Duskline Grand Prix** — a pseudo-3D circuit racer at sunset, written from scratch in plain JavaScript with no libraries and no assets: every sprite is drawn in code and every sound is synthesised with WebAudio. Three laps of a winding coastal loop against seven rival cars, with a lap counter, speed readout, live race position, lap timing, off-road rumble and a chequered-flag finish. It plays offline in a desktop browser from the static files under `game/`.

## Run it

```sh
node main.ts          # assembles the entry into /output (or $MAKEFUN_OUTPUT_DIR)
# then serve the game folder with any static server and open game/index.html:
python3 -m http.server --directory game 8000
```

Controls: ↑/W accelerate, ↓/S brake, ←/→ or A/D steer — or hold the mouse to drive.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ybz8x0d2&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
