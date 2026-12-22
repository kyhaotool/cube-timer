# Handoff / next steps

State of the project at the end of this work session.

## Shipped

- Offline 3x3 timer + 3D virtual cube (`js/renderer.js`, `js/cube.js`).
- csTimer-style UI: pastel shell, left icon bar, session box, scramble bar, LCD timer (`js/lcd.js`).
- Cube skins (5), rank/XP, races vs bots (1v1 / 2v2 / multi), algorithm book (24 algs), solve effects, view hub bar.
- Security suite: 10 sections x 20 checks = 200 checks (`security/run-security-tests.js`), report in `security/report.md`, manual guide in `security/MANUAL-TESTS.md`.
- Online: <https://kyhaotool.github.io/cube-timer/> (source: <https://github.com/kyhaotool/cube-timer>).

## Queue (not started)

1. **Inspection 15s + penalties (+2 / DNF)** for the clone.
   - Requires changing a solve from `number` to an object (e.g. `{ t: ms, p: 0 | 2 | 'dnf' }`).
   - Touch points: `js/app.js` (`loadSolves`, `saveSolves`, `onFinish`, `formatAverage`, `meanOf`, `renderStats`, `renderHistory`, `exportTimes`), `js/features.js` (`solveXp`), `security/run-security-tests.js` expectations.
   - Do it as one complete, tested change; the app is green right now and should stay that way.
2. **Multiple sessions** (create / switch / rename / delete, each with its own solve list).
3. **Real online multiplayer** (the current races are offline bots). Needs a backend, e.g. Cloudflare Workers + Durable Objects or a WebSocket server, plus matchmaking.
4. **CSP for the deployment**: `_headers` currently sets XFO / nosniff / referrer / permissions / HSTS. A CSP needs testing because csTimer relies on inline scripts.
6. **Fork csTimer itself** (user request): rebuild the GPLv3 source internally with rank, solo/multiplayer, skins and effects merged into the original UI. Big project: start from https://github.com/cs0x7f/cstimer (or the uncompressed /src/ build), keep the original 1:1 mirror untouched, and only ship a fork if it is fully tested.
5. **Deploy the clone's latest build to Cloudflare Pages** (currently only GitHub Pages; the Cloudflare deployment hosts the 1:1 csTimer mirror). Requires a fresh Cloudflare OAuth login or an API token.

## Notes

- `isTrusted` checks block scripted keyboard/pointer input; this is deterrence, not real anti-cheat.
- Sub-1s solves give no rank XP.
- The 1:1 csTimer mirror lives in `/home/kyhao/cstimer-mirror` and is deployed at <https://cstimer-offline.pages.dev> and <https://kyhaotool.github.io/cstimer-offline/>.
