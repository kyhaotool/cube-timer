# Cube Timer - offline 3x3 timer & virtual cube

Offline speedcubing timer with an interactive 3D 3x3 virtual cube, styled after [csTimer](https://cstimer.net/). No dependencies, no network.

**Online:** <https://kyhaotool.github.io/cube-timer/>

![Cube Timer screenshot](docs/screenshot.png)

## Run

Open `index.html` directly, or:

```bash
cd cstimer-offline
python3 -m http.server 8000
# http://localhost:8000
```

## Features

- **Timer**: hold `Space` (red -> green after 0.3s), release to start, `Space` to stop. Configurable hold time. Best / ao5 / ao12 / mean, full history in `localStorage`.
- **Scramble**: 20-move 3x3 scramble, copy or apply to the virtual cube.
- **Virtual cube 3x3**: drag a sticker to turn its layer (middle slices included), drag the background to orbit, scroll to zoom. Keyboard `U D L R F B M E S` (+`Shift` = counter-clockwise), `Backspace` = undo. Move counter and move history. Auto-solved detection.
- **Cube skins**: Classic, Pastel, Neon, Colorblind, Ocean - persisted.
- **Rank ("cày rank")**: XP from solves (faster = more) plus race wins, 9 ranks from Rookie to Legend with a progress bar.
- **Races vs bots**: 1v1, 2v2 and 4-player modes, 4 difficulty levels, live progress bars and results; wins give bonus rank XP. (Offline bots - real online multiplayer needs a server.)
- **View hub bar**: toggle Timer / Cube / Race / Times, open the algorithm book, and switch skins from one place.
- **Algorithm book**: 24 algorithms (beginner, triggers, 2-look OLL/PLL, T/Y-perm) with search, category filter and click-to-copy.
- **Effects**: pixel burst when a cube is solved, glow while the timer runs.
- **Security suite**: 10 sections x 20 checks = 200 automated checks (XSS, storage tampering, prototype pollution, event spoofing, DoS, headers, privacy...). Run `node security/run-security-tests.js`; report in `security/report.md`, manual guide in `security/MANUAL-TESTS.md`.
- **Auto timer**: starts on the first cube move after a scramble, stops when the cube is solved.

## Anti-cheat / anti-clone (honest limits)

- Keyboard and pointer input from scripts (`event.isTrusted === false`) is ignored, so naive console automation does not move the cube or the timer.
- Solves under 1 second give no rank XP.
- This is a browser-only app: a determined user can always patch the JS, so these checks are deterrence, not security.
- A public static site cannot be protected from being copied. The source is already published (that is a feature, not a bug); use the license and attribution to govern reuse.

## Structure

```
index.html
css/style.css
js/cube.js        cube model, scramble, solved check
js/renderer.js    canvas 3D renderer + drag interaction + particles
js/timer.js       timer state machine
js/lcd.js         seven-segment SVG timer display
js/app.js         timer, stats, session, virtual cube wiring
js/algorithms.js  algorithm book data
js/features.js    skins, rank, races, algorithm book, effects hooks
```
