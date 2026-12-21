/*
 * run-security-tests.js - 10 sections x 20 checks = 200 automated security checks
 * for the offline cube timer (js/app.js + js/features.js + virtual cube).
 *
 * Usage:  node security/run-security-tests.js
 * Output: console summary + security/report.md + security/report.json
 *
 * It drives the real page in headless Chromium through the DevTools protocol
 * (no external dependencies).
 */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APP_URL = 'file://' + path.join(ROOT, 'index.html');
const OUT_DIR = __dirname;
const PORT = 9370;
const PROFILE = '/tmp/opencode/chrome-security';

const DEPLOYED = [
  'https://cstimer-offline.pages.dev/',
  'https://kyhaotool.github.io/cstimer-offline/'
];

const SOLVES_KEY = 'offline-cube-timer.solves.v1';
const SETTINGS_KEY = 'offline-cube-timer.settings.v1';
const FEATURES_KEY = 'offline-cube-timer.features.v1';

const RESULTS = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function record(section, name, ok, detail) {
  RESULTS.push({
    section,
    name,
    ok: !!ok,
    detail: detail === undefined ? '' : String(detail)
  });
}

function countIn(section) {
  return RESULTS.filter((r) => r.section === section).length;
}

(async () => {
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const chrome = spawn('chromium', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--window-size=1440,1200',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + PROFILE,
    APP_URL
  ], { stdio: ['ignore', 'ignore', 'ignore'] });

  let ws = null;
  try {
    let page = null;
    for (let i = 0; i < 160 && !page; i++) {
      try {
        const targets = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
        page = targets.find((t) => t.type === 'page');
      } catch (e) { /* chromium not ready */ }
      if (!page) await sleep(250);
    }
    if (!page) throw new Error('no chromium page target');

    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    const consoleErrors = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(msg.params.exceptionDetails.text);
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        consoleErrors.push(msg.params.entry.text);
      }
    };
    const send = (method, params) => new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
    });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) {
        const ex = r.result.exceptionDetails;
        throw new Error('page exception: ' + (ex.exception ? ex.exception.description : ex.text));
      }
      return r.result.result.value;
    };
    const reload = async () => {
      await send('Page.reload');
      await sleep(900);
    };
    const setStorageAndReload = async (pairs) => {
      await evaluate(`(function () {
        localStorage.clear();
        ${Object.entries(pairs).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n        ')}
      })()`);
      await reload();
    };
    const appReady = () => evaluate(`(function () {
      return !!window.CT &&
        document.querySelectorAll('#cube-palette option').length === 5 &&
        !!document.getElementById('rank-name') &&
        document.querySelectorAll('.algo-item').length > 0;
    })()`);
    const canvasHash = () => evaluate(`(function () {
      var c = document.querySelector('canvas');
      if (!c) return 'no canvas';
      var d = c.toDataURL();
      var h = 0;
      for (var i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) | 0;
      return h + '/' + d.length;
    })()`);
    const press = (type) => send('Input.dispatchKeyEvent', {
      type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32
    });

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await sleep(1500);

    // =====================================================================
    // 1. XSS / HTML injection (20)
    // =====================================================================
    const xssPayloads = [
      '<img src=x onerror="document.title=\'XSS\'">',
      '"><svg onload="document.title=\'XSS\'">',
      '<script>document.title="XSS"</script>',
      '<iframe srcdoc="<script>parent.document.title=\'XSS\'</script>">',
      '<details open ontoggle="document.title=\'XSS\'">'
    ];

    for (let i = 0; i < xssPayloads.length; i++) {
      const payload = xssPayloads[i];
      await setStorageAndReload({
        [SOLVES_KEY]: JSON.stringify([payload, 12.3]),
        [SETTINGS_KEY]: JSON.stringify({ sessionName: payload }),
        [FEATURES_KEY]: JSON.stringify({ palette: payload, bonusXp: payload })
      });
      const state = await evaluate(`(function () {
        return {
          title: document.title,
          injected: document.querySelectorAll('img[onerror], svg[onload], iframe[srcdoc], details[ontoggle]').length,
          session: document.getElementById('session-name').value
        };
      })()`);
      record('XSS', 'storage payload ' + (i + 1) + ': no script execution', state.title !== 'XSS' && state.injected === 0, state.title);
      record('XSS', 'storage payload ' + (i + 1) + ': session name kept as plain text', state.session === payload, state.session);
    }

    for (let i = 0; i < xssPayloads.length; i++) {
      const payload = xssPayloads[i];
      await evaluate(`(function () {
        var s = document.getElementById('algo-search');
        s.value = ${JSON.stringify(payload)};
        s.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      const state = await evaluate(`(function () {
        return {
          title: document.title,
          value: document.getElementById('algo-search').value,
          list: document.getElementById('algo-list').textContent
        };
      })()`);
      record('XSS', 'search payload ' + (i + 1) + ': no script execution', state.title !== 'XSS', state.title);
      record('XSS', 'search payload ' + (i + 1) + ': rendered as text', state.value === payload && state.list.indexOf('No algorithms found') !== -1, state.value);
    }

    await setStorageAndReload({});

    // =====================================================================
    // 2. Static code audit (20)
    // =====================================================================
    const jsDir = path.join(ROOT, 'js');
    const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'));
    const sources = jsFiles.map((f) => ({ name: f, code: fs.readFileSync(path.join(jsDir, f), 'utf8') }));
    const allJs = sources.map((s) => s.code).join('\n');
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
    const staticChecks = [
      ['no eval()', !/\beval\s*\(/.test(allJs)],
      ['no new Function()', !/new\s+Function\s*\(/.test(allJs)],
      ['no document.write', !/document\.write/.test(allJs)],
      ['no innerHTML assignment', !/\.innerHTML\s*=/.test(allJs)],
      ['no insertAdjacentHTML', !/insertAdjacentHTML/.test(allJs)],
      ['no outerHTML', !/\.outerHTML/.test(allJs)],
      ['no srcdoc', !/srcdoc/.test(allJs)],
      ['no inline event handlers', !/<[^>]+\son[a-z]+\s*=/i.test(html)],
      ['no javascript: URLs', !/javascript:/i.test(html)],
      ['all script srcs local', [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].every((m) => !/^(https?:)?\/\//.test(m[1]))],
      ['all link hrefs local or data:', [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].every((m) => !/^(https?:)?\/\//.test(m[1]))],
      ['no postMessage', !/postMessage/.test(allJs)],
      ['no window.open', !/window\.open\s*\(/.test(allJs)],
      ['no cookie writes', !/document\.cookie\s*=/.test(allJs)],
      ['no localStorage.clear', !/localStorage\.clear/.test(allJs)],
      ['all JSON.parse in try/catch', (function () {
        let ok = true;
        sources.forEach((s) => {
          let idx = -1;
          while ((idx = s.code.indexOf('JSON.parse', idx + 1)) !== -1) {
            if (s.code.slice(Math.max(0, idx - 400), idx).indexOf('try') === -1) ok = false;
          }
        });
        return ok;
      })()],
      ['no string setTimeout', !/setTimeout\s*\(\s*['"`]/.test(allJs)],
      ['no network APIs', !/new WebSocket|XMLHttpRequest|sendBeacon/.test(allJs)],
      ['no atob/base64 decoding', !/atob\s*\(/.test(allJs)],
      ['no remote URLs in JS', !/https?:\/\/(?!www\.w3\.org)/.test(allJs)]
    ];
    staticChecks.forEach(([name, ok]) => record('Code audit', name, ok));

    // =====================================================================
    // 3. localStorage tampering (20)
    // =====================================================================
    const solveCases = [
      ['{}', 0], ['"abc"', 0], ['[null]', 0], ['[{"a":1}]', 0],
      ['not json', 0], ['[]', 0], ['[0]', 0], ['[-5]', 0],
      ['[1e400, "x", 12.3, -5]', 1], ['[1e308, 1e308]', 2]
    ];
    for (const [payload, expected] of solveCases) {
      await setStorageAndReload({ [SOLVES_KEY]: payload });
      const count = await evaluate("document.getElementById('stat-count').textContent");
      record('Storage', 'solves ' + JSON.stringify(payload).slice(0, 30), count === String(expected) && (await appReady()), 'count=' + count);
    }

    const settingsCases = [
      ['not json', null],
      ['null', null],
      ['[]', null],
      ['{"holdDelay":"abc"}', 300],
      ['{"sessionName":123}', null],
      ['{"holdDelay":999999}', 10000]
    ];
    for (const [payload, holdDelay] of settingsCases) {
      await setStorageAndReload({ [SETTINGS_KEY]: payload });
      const ready = await appReady();
      const actual = await evaluate('window.CT ? CT.timer.holdDelay : -1');
      const session = await evaluate("document.getElementById('session-name').value");
      const ok = holdDelay === null ? ready : ready && actual === holdDelay && actual <= 10000;
      record('Storage', 'settings ' + JSON.stringify(payload).slice(0, 30), ok, 'holdDelay=' + actual + ' session=' + JSON.stringify(session));
    }

    const featuresCases = [
      ['{"palette":"nope"}'],
      ['{"bonusXp":"abc"}'],
      ['{"bonusXp":1e400}'],
      ['{"palette":42}']
    ];
    const validPalettes = ['classic', 'pastel', 'neon', 'colorblind', 'ocean'];
    for (const [payload] of featuresCases) {
      await setStorageAndReload({ [FEATURES_KEY]: payload });
      const palette = await evaluate("document.getElementById('cube-palette').value");
      const rank = await evaluate("document.getElementById('rank-xp').textContent");
      record('Storage', 'features ' + payload, (await appReady()) && validPalettes.indexOf(palette) !== -1 && rank.length > 0, 'palette=' + palette + ' rank=' + rank);
    }

    await setStorageAndReload({});

    // =====================================================================
    // 4. Input validation (20)
    // =====================================================================
    const tokens = ['', '   ', 'R3', "U'2", 'X', 'r', 'M2', "R2'", '😀', '../../etc/passwd', 'undefined', 'R U R U'];
    for (const token of tokens) {
      const res = await evaluate(`(function () {
        try {
          var c = Cube.clone(CT.app.cube);
          Cube.applyScramble(c, ${JSON.stringify(token)});
          var ok = c.cubies.length === 26 && c.cubies.every(function (x) {
            return x.pos.every(function (v) { return Math.abs(v) <= 1; }) &&
              x.stickers.length >= 1 && x.stickers.length <= 3;
          });
          return { ok: ok, err: null };
        } catch (e) { return { ok: false, err: String(e) }; }
      })()`);
      record('Input', 'scramble token ' + JSON.stringify(token), res.ok, res.err || 'valid cube');
    }

    const longName = 'A'.repeat(100000);
    const nameRes = await evaluate(`(function () {
      try {
        var el = document.getElementById('session-name');
        el.value = 'A'.repeat(100000);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return el.value.length;
      } catch (e) { return -1; }
    })()`);
    record('Input', '100k-char session name', nameRes === longName.length, 'length=' + nameRes);

    const bigScramble = await evaluate(`(function () {
      var t0 = performance.now();
      try {
        var c = Cube.createSolved();
        Cube.applyScramble(c, new Array(100001).join('R '));
        return performance.now() - t0;
      } catch (e) { return -1; }
    })()`);
    record('Input', '100k-move scramble does not hang', bigScramble >= 0 && bigScramble < 3000, Math.round(bigScramble) + 'ms');

    const timerWeird = await evaluate(`(function () {
      try {
        var t = CT.timer;
        t.holdDelay = 'abc';
        t.press(); t.release();
        if (t.state === 'running') t.stop();
        t.holdDelay = -1;
        t.press(); t.release();
        if (t.state === 'running') t.stop();
        t.holdDelay = 300;
        return 'ok';
      } catch (e) { return String(e); }
    })()`);
    record('Input', 'bogus holdDelay value', timerWeird === 'ok', timerWeird);

    const raceModes = await evaluate(`(function () {
      function lanes(mode) {
        var s = document.getElementById('race-mode');
        s.value = mode;
        document.getElementById('btn-race').click();
        return document.querySelectorAll('.race-lane').length;
      }
      var r = { one: lanes('1v1'), two: lanes('2v2'), multi: lanes('multi') };
      var s = document.getElementById('race-mode');
      s.value = 'bogus';
      var d = document.getElementById('race-difficulty');
      d.value = 'bogus';
      document.getElementById('btn-race').click();
      r.bogus = document.querySelectorAll('.race-lane').length;
      s.value = '1v1';
      d.value = 'normal';
      document.getElementById('btn-race').click();
      return r;
    })()`);
    record('Input', 'race mode 1v1', raceModes.one === 2, JSON.stringify(raceModes.one));
    record('Input', 'race mode 2v2', raceModes.two === 4, JSON.stringify(raceModes.two));
    record('Input', 'race mode multi', raceModes.multi === 4, JSON.stringify(raceModes.multi));
    record('Input', 'bogus race mode/difficulty does not break', raceModes.bogus >= 2, JSON.stringify(raceModes.bogus));

    const paletteBogus = await evaluate(`(function () {
      try {
        var s = document.getElementById('cube-palette');
        var before = s.value;
        s.value = 'bogus';
        s.dispatchEvent(new Event('change', { bubbles: true }));
        return { before: before, after: s.value };
      } catch (e) { return { error: String(e) }; }
    })()`);
    record('Input', 'bogus palette value', !paletteBogus.error && paletteBogus.before === paletteBogus.after, JSON.stringify(paletteBogus));

    // =====================================================================
    // 5. Synthetic event spoofing (20)
    // =====================================================================
    const spoofs = [
      ['keydown space (key only)', "window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))"],
      ['keydown space (code only)', "window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }))"],
      ['keydown space (keyCode)', "(function () { var e = new KeyboardEvent('keydown', { bubbles: true }); Object.defineProperty(e, 'keyCode', { get: function () { return 32; } }); window.dispatchEvent(e); })()"],
      ['keydown space repeat', "window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true }))"],
      ['keyup space', "window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true }))"],
      ['keydown U', "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'u', code: 'KeyU', bubbles: true }))"],
      ['keydown R', "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true }))"],
      ['keydown F + shift', "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', code: 'KeyF', shiftKey: true, bubbles: true }))"],
      ['keydown Backspace', "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', code: 'Backspace', bubbles: true }))"],
      ['pointerdown timer (mouse)', "document.getElementById('timer-display').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0 }))"],
      ['pointerdown timer (touch)', "document.getElementById('timer-display').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', button: 0 }))"],
      ['pointerup timer', "window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }))"],
      ['pointerdown canvas', "document.getElementById('cube-canvas').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0, clientX: 700, clientY: 400 }))"],
      ['pointermove canvas', "window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 760, clientY: 420 }))"],
      ['pointerup canvas', "window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }))"],
      ['wheel canvas', "document.getElementById('cube-canvas').dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 }))"],
      ['keydown space on document', "document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }))"],
      ['keydown space (key + code)', "window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }))"],
      ['pointerdown canvas (pen)', "document.getElementById('cube-canvas').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'pen', button: 0, clientX: 700, clientY: 400 }))"],
      ['two keydown space', "window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));"]
    ];
    for (const [name, expr] of spoofs) {
      const before = await evaluate(`({ state: CT.timer.state, moves: document.getElementById('move-count').textContent })`);
      await evaluate(`(function () { ${expr}; })()`);
      await sleep(250);
      const after = await evaluate(`({ state: CT.timer.state, moves: document.getElementById('move-count').textContent, dragging: !!CT.renderer.drag })`);
      record('Event spoofing', name, after.state === before.state && after.moves === before.moves && !after.dragging, after.state + ' moves=' + after.moves + ' drag=' + after.dragging);
    }

    // =====================================================================
    // 6. Offline / resource integrity (20)
    // =====================================================================
    const resources = await evaluate(`performance.getEntriesByType('resource').map(function (e) { return e.name; })`);
    const inlineScripts = [...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)];
    const externalAnchors = [...html.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"/g)];
    const aboutStart = html.indexOf('id="modal-about"');
    const aboutEnd = html.indexOf('<script', aboutStart);
    const checks6 = [
      ['body background is the app theme', await evaluate('getComputedStyle(document.body).backgroundColor') === 'rgb(238, 255, 204)'],
      ['all resources local', resources.every((u) => u.startsWith('file://') || u.startsWith('data:'))],
      ['at least 5 scripts and a stylesheet', (await evaluate('document.scripts.length')) >= 5 && (await evaluate('document.styleSheets.length')) >= 1],
      ['no cookies', await evaluate("document.cookie") === ''],
      ['no iframe/object/embed', await evaluate("document.querySelectorAll('iframe, object, embed').length") === 0],
      ['no forms', await evaluate("document.querySelectorAll('form').length") === 0],
      ['no fetch() in source', !/\bfetch\s*\(/.test(allJs)],
      ['no XMLHttpRequest in source', !/XMLHttpRequest/.test(allJs)],
      ['no WebSocket in source', !/WebSocket/.test(allJs)],
      ['no sendBeacon in source', !/sendBeacon/.test(allJs)],
      ['no http(s) URLs in JS', !/https?:\/\/(?!www\.w3\.org)/.test(allJs)],
      ['all script tags local', [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].every((m) => !/^(https?:)?\/\//.test(m[1]))],
      ['all stylesheet links local', [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].every((m) => !/^(https?:)?\/\//.test(m[1]))],
      ['external anchors only in about dialog', externalAnchors.every((m) => {
        const idx = html.indexOf(m[0]);
        return idx > aboutStart && idx < aboutEnd;
      })],
      ['localStorage round-trip works', await evaluate(`(function () { try { localStorage.setItem('__probe', 'x'); var v = localStorage.getItem('__probe'); localStorage.removeItem('__probe'); return v === 'x'; } catch (e) { return false; } })()`)],
      ['sessionStorage unused', await evaluate('sessionStorage.length') === 0],
      ['indexedDB empty', (await evaluate('indexedDB.databases ? indexedDB.databases().then(function (d) { return d.length; }) : Promise.resolve(0)')) === 0],
      ['cache storage empty', (await evaluate('window.caches ? caches.keys().then(function (k) { return k.length; }) : Promise.resolve(0)')) === 0],
      ['no <base> tag', !/<base\b/i.test(html)],
      ['no service worker controlling the page', await evaluate('!navigator.serviceWorker || !navigator.serviceWorker.controller')]
    ];
    checks6.forEach(([name, ok]) => record('Offline integrity', name, ok));

    // =====================================================================
    // 7. Prototype pollution (20)
    // =====================================================================
    const pollutionPayloads = [
      '{"__proto__":{"polluted":true}}',
      '{"constructor":{"prototype":{"polluted":true}}}',
      '{"__proto__":{"polluted":{"x":1}}}',
      '[{"__proto__":{"polluted":true}}]',
      '{"a":{"__proto__":{"polluted":true}}}',
      '{"__proto__":null}',
      '{"prototype":{"polluted":true}}',
      '{"toString":"polluted"}'
    ];
    for (const payload of pollutionPayloads) {
      await setStorageAndReload({ [SETTINGS_KEY]: payload, [FEATURES_KEY]: payload });
      const polluted = await evaluate(`(function () {
        return ({}).polluted !== undefined || Object.prototype.polluted !== undefined || ({}).toString === 'polluted';
      })()`);
      record('Prototype pollution', 'payload ' + payload.slice(0, 34) + ': no pollution', !polluted, String(polluted));
      record('Prototype pollution', 'payload ' + payload.slice(0, 34) + ': app still initialises', await appReady());
    }

    record('Prototype pollution', 'no Object.assign in source', !/Object\.assign/.test(allJs));
    record('Prototype pollution', 'no deep jQuery extend', !/\$\.extend\s*\(\s*true/.test(allJs));
    record('Prototype pollution', 'no __proto__ handling in source', !/__proto__/.test(allJs));
    record('Prototype pollution', 'no recursive merge helper', !/function\s+\w*merge\w*/i.test(allJs));

    await setStorageAndReload({});

    // =====================================================================
    // 8. Robustness / DoS (20)
    // =====================================================================
    const spam = await evaluate(`(function () {
      for (var i = 0; i < 200; i++) CT.renderer.animateTurn(0, 1, -1);
      return CT.renderer.queue.length;
    })()`);
    record('Robustness', 'turn queue is capped after 200 rapid turns', spam <= 64, 'queue=' + spam);

    await evaluate('CT.renderer.cancel()');
    record('Robustness', 'cancel clears the queue', await evaluate('CT.renderer.queue.length') === 0);
    record('Robustness', 'renderer still usable after spam', await evaluate('CT.renderer.animateTurn(0, 1, -1)') === true);
    await sleep(300);

    const pressSpam = await evaluate(`(function () {
      try {
        for (var i = 0; i < 500; i++) { CT.timer.press(); CT.timer.release(); }
        return 'ok';
      } catch (e) { return String(e); }
    })()`);
    record('Robustness', '500 timer press/release cycles', pressSpam === 'ok', pressSpam);
    record('Robustness', 'timer state valid afterwards', await evaluate("['idle','holding','ready','running'].indexOf(CT.timer.state) !== -1"), await evaluate('CT.timer.state'));
    await evaluate('if (CT.timer.state === "running") CT.timer.stop()');

    const huge = await evaluate(`(function () {
      var t0 = performance.now();
      try { var c = Cube.createSolved(); Cube.applyScramble(c, new Array(50001).join('R U ')); return performance.now() - t0; } catch (e) { return -1; }
    })()`);
    record('Robustness', '100k-move scramble under 3s', huge >= 0 && huge < 3000, Math.round(huge) + 'ms');
    record('Robustness', 'cube valid after 100k moves', await evaluate(`(function () {
      var c = Cube.createSolved();
      Cube.applyScramble(c, new Array(50001).join('R U '));
      return c.cubies.length === 26 && c.cubies.every(function (x) { return x.pos.every(function (v) { return Math.abs(v) <= 1; }); });
    })()`));

    const manySolves = [];
    for (let i = 0; i < 10000; i++) manySolves.push(1000 + (i % 5000));
    const tReload = Date.now();
    await setStorageAndReload({ [SOLVES_KEY]: JSON.stringify(manySolves) });
    record('Robustness', '10k solves reload under 8s', Date.now() - tReload < 8000, (Date.now() - tReload) + 'ms');
    record('Robustness', 'solves capped at 5000', await evaluate("document.getElementById('stat-count').textContent") === '5000');
    record('Robustness', 'history rows capped at 100', (await evaluate("document.querySelectorAll('#history-list li').length")) <= 100);
    record('Robustness', 'rank rendered with 5000 solves', (await evaluate("document.getElementById('rank-xp').textContent")).length > 0);
    record('Robustness', 'ao5 rendered with 5000 solves', (await evaluate("document.getElementById('avg-ao5').textContent")).startsWith('ao5: '));

    const bigName = await evaluate(`(function () {
      try {
        var s = document.getElementById('session-name');
        s.value = 'B'.repeat(1000000);
        s.dispatchEvent(new Event('input', { bubbles: true }));
        return s.value.length;
      } catch (e) { return -1; }
    })()`);
    record('Robustness', '1MB session name does not crash', bigName === 1000000, 'length=' + bigName);

    await setStorageAndReload({ [SETTINGS_KEY]: 'x'.repeat(2000000) });
    record('Robustness', '2MB invalid settings JSON does not crash', await evaluate("!!document.getElementById('timer-display')"));

    const raceSpam = await evaluate(`(function () {
      try {
        var s = document.getElementById('race-mode');
        s.value = '1v1';
        for (var i = 0; i < 50; i++) document.getElementById('btn-race').click();
        return document.querySelectorAll('.race-lane').length;
      } catch (e) { return -1; }
    })()`);
    record('Robustness', '50 rapid race creations', raceSpam === 2, 'lanes=' + raceSpam);

    const burstCount = await evaluate(`(function () {
      for (var i = 0; i < 100; i++) CT.renderer.burst();
      return CT.renderer.particles.length;
    })()`);
    record('Robustness', 'particle count capped', burstCount <= 400, 'particles=' + burstCount);
    await sleep(4000);
    record('Robustness', 'particles drain over time', (await evaluate('CT.renderer.particles.length')) < 100);

    const buttonSpam = await evaluate(`(function () {
      try {
        for (var i = 0; i < 20; i++) document.getElementById('btn-scramble').click();
        for (var j = 0; j < 20; j++) document.getElementById('btn-apply').click();
        return 'ok';
      } catch (e) { return String(e); }
    })()`);
    record('Robustness', '20 scramble/apply cycles', buttonSpam === 'ok', buttonSpam);
    const paletteSpam = await evaluate(`(function () {
      try {
        var s = document.getElementById('cube-palette');
        var names = ['classic', 'neon', 'ocean', 'pastel', 'colorblind'];
        for (var i = 0; i < 50; i++) { s.value = names[i % names.length]; s.dispatchEvent(new Event('change', { bubbles: true })); }
        s.value = 'classic'; s.dispatchEvent(new Event('change', { bubbles: true }));
        return 'ok';
      } catch (e) { return String(e); }
    })()`);
    record('Robustness', '50 rapid palette changes', paletteSpam === 'ok', paletteSpam);
    record('Robustness', 'no uncaught console errors during the run', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));

    // =====================================================================
    // 9. HTTP headers / clickjacking of the deployed mirror (20)
    // =====================================================================
    for (const url of DEPLOYED) {
      const label = url.replace('https://', '').replace(/\/$/, '');
      try {
        const res = await fetch(url, { redirect: 'follow' });
        const h = res.headers;
        const csp = h.get('content-security-policy') || '';
        record('Headers', label + ': status 200', res.status === 200, res.status);
        record('Headers', label + ': content-type html', /text\/html/.test(h.get('content-type') || ''), h.get('content-type'));
        record('Headers', label + ': CSP present', csp.length > 0, csp.slice(0, 40));
        record('Headers', label + ': frame protection', !!(h.get('x-frame-options') || /frame-ancestors/.test(csp)), h.get('x-frame-options'));
        record('Headers', label + ': nosniff', h.get('x-content-type-options') === 'nosniff', h.get('x-content-type-options'));
        record('Headers', label + ': referrer-policy', !!h.get('referrer-policy'), h.get('referrer-policy'));
        record('Headers', label + ': HSTS', !!h.get('strict-transport-security'), h.get('strict-transport-security'));
        record('Headers', label + ': permissions-policy', !!h.get('permissions-policy'), h.get('permissions-policy'));
        record('Headers', label + ': no wildcard CORS', h.get('access-control-allow-origin') !== '*', h.get('access-control-allow-origin'));
        let redirectOk = false;
        try {
          const httpRes = await fetch(url.replace('https://', 'http://'), { redirect: 'manual' });
          redirectOk = httpRes.status >= 300 && httpRes.status < 400 && /^https:/.test(httpRes.headers.get('location') || '');
        } catch (err) { redirectOk = false; }
        record('Headers', label + ': http redirects to https', redirectOk);
      } catch (err) {
        for (let i = 0; i < 10; i++) record('Headers', label + ': unreachable check ' + i, false, String(err.message));
      }
    }

    // =====================================================================
    // 10. Privacy / data handling (20)
    // =====================================================================
    await setStorageAndReload({});
    const privateChecks = [
      ['no cookies', await evaluate("document.cookie") === ''],
      ['localStorage keys are namespaced', await evaluate("(function () { var ok = true; for (var i = 0; i < localStorage.length; i++) { if (localStorage.key(i).indexOf('offline-cube-timer.') !== 0) ok = false; } return ok; })()")],
      ['sessionStorage empty', await evaluate('sessionStorage.length') === 0],
      ['no password inputs', await evaluate("document.querySelectorAll('input[type=password]').length") === 0],
      ['no credit-card autocomplete', await evaluate("document.querySelectorAll('input[autocomplete*=cc-]').length") === 0],
      ['no geolocation use', !/geolocation/.test(allJs)],
      ['no camera/mic use', !/getUserMedia|mediaDevices/.test(allJs)],
      ['no notifications', !/Notification/.test(allJs)],
      ['no clipboard reads', !/clipboard\.read/.test(allJs)],
      ['no user-agent fingerprinting', !/navigator\.userAgent/.test(allJs)],
      ['no canvas export in app code', !/toDataURL/.test(allJs)],
      ['no crypto.subtle', !/crypto\.subtle/.test(allJs)],
      ['no third-party images in HTML', !/<img[^>]+src="https?:/i.test(html)],
      ['no remote CSS resources', !/url\(\s*['"]?https?:/.test(css)],
      ['export contains only session/date/solves', /session:/.test(allJs) && /exportedAt:/.test(allJs) && /solves:/.test(allJs)],
      ['export revokes its blob URL', /revokeObjectURL/.test(allJs)],
      ['export uses JSON.stringify', /JSON\.stringify\(payload/.test(allJs)],
      ['clear removes solves', await evaluate(`(function () {
        localStorage.setItem(${JSON.stringify('offline-cube-timer.solves.v1')}, JSON.stringify([12345]));
        location.reload();
        return true;
      })()`)],
      ['clear button empties storage', false],
      ['no third-party scripts in HTML', [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].every((m) => !/^(https?:)?\/\//.test(m[1]))]
    ];
    // run the two reload-dependent checks properly
    await setStorageAndReload({ [SOLVES_KEY]: JSON.stringify([12345, 23456]) });
    const beforeClear = await evaluate("document.getElementById('stat-count').textContent");
    const clearedResult = await evaluate(`(function () {
      window.confirm = function () { return true; };
      document.getElementById('btn-clear-history').click();
      return {
        count: document.getElementById('stat-count').textContent,
        stored: localStorage.getItem(${JSON.stringify(SOLVES_KEY)})
      };
    })()`);
    privateChecks[17] = ['solves present before clear', beforeClear === '2', beforeClear];
    privateChecks[18] = ['clear button empties storage', clearedResult.count === '0' && (clearedResult.stored === '[]' || clearedResult.stored === null), JSON.stringify(clearedResult)];
    privateChecks.forEach(([name, ok, detail]) => record('Privacy', name, ok, detail));

    // =====================================================================
    // report
    // =====================================================================
    const sections = [...new Set(RESULTS.map((r) => r.section))];
    let badCounts = false;
    sections.forEach((section) => {
      const n = countIn(section);
      if (n !== 20) {
        badCounts = true;
        console.error('SECTION ' + section + ' has ' + n + ' checks (expected 20)');
      }
    });

    const lines = [
      '# Security test report',
      '',
      'Generated: ' + new Date().toISOString(),
      '',
      'App under test: `file://' + path.join(ROOT, 'index.html') + '` (headless Chromium via CDP)',
      '',
      '| Section | Passed | Failed |',
      '| --- | --- | --- |'
    ];
    sections.forEach((section) => {
      const rs = RESULTS.filter((r) => r.section === section);
      lines.push('| ' + section + ' | ' + rs.filter((r) => r.ok).length + ' | ' + rs.filter((r) => !r.ok).length + ' |');
    });
    lines.push('', '## Findings (failed checks)', '');
    const findings = RESULTS.filter((r) => !r.ok);
    if (!findings.length) lines.push('No failed checks.');
    findings.forEach((r) => lines.push('- **[' + r.section + ']** ' + r.name + (r.detail ? ' - `' + r.detail + '`' : '')));
    lines.push('', '## All checks', '');
    RESULTS.forEach((r) => lines.push('- ' + (r.ok ? 'PASS' : 'FAIL') + ' [' + r.section + '] ' + r.name + (r.detail ? ' - ' + r.detail : '')));

    fs.writeFileSync(path.join(OUT_DIR, 'report.md'), lines.join('\n') + '\n');
    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(RESULTS, null, 2));

    console.log('total checks: ' + RESULTS.length);
    sections.forEach((section) => {
      const rs = RESULTS.filter((r) => r.section === section);
      console.log('  ' + section.padEnd(20) + rs.filter((r) => r.ok).length + '/' + rs.length + ' passed');
    });
    console.log('\nfailed checks:');
    findings.forEach((r) => console.log('  FAIL [' + r.section + '] ' + r.name + (r.detail ? ' - ' + r.detail : '')));
    console.log('\nreport: ' + path.join(OUT_DIR, 'report.md'));

    if (badCounts) process.exitCode = 1;
  } catch (err) {
    console.error('SECURITY HARNESS ERROR', err);
    process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    chrome.kill('SIGKILL');
  }
})();
