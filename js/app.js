/*
 * app.js - wires the timer, stats, session box and virtual cube together.
 */
(function () {
  'use strict';

  var Cube = window.Cube;
  var Timer = window.Timer;
  var formatTime = window.formatTime;

  var SOLVES_KEY = 'offline-cube-timer.solves.v1';
  var SETTINGS_KEY = 'offline-cube-timer.settings.v1';

  function $(id) { return document.getElementById(id); }

  var el = {
    timer: $('timer-display'),
    avgAo5: $('avg-ao5'),
    avgAo12: $('avg-ao12'),
    statBest: $('stat-best'),
    statCount: $('stat-count'),

    scramble: $('scramble'),
    scrambleType: $('scramble-type'),
    scrambleLen: $('scramble-len'),
    btnScramble: $('btn-scramble'),
    btnApply: $('btn-apply'),
    btnCopy: $('btn-copy'),

    history: $('history-list'),
    timesSummary: $('times-summary'),
    btnClearHistory: $('btn-clear-history'),
    btnClearSession: $('btn-clear-session'),

    canvas: $('cube-canvas'),
    cubeStatus: $('cube-status'),
    btnUndo: $('btn-undo'),
    btnReset: $('btn-reset-cube'),
    btnView: $('btn-view-reset'),
    moveCount: $('move-count'),
    moveHistory: $('move-history'),
    autoTimer: $('auto-timer'),
    autoTimer2: $('auto-timer-2'),

    sessionName: $('session-name'),
    sessCurrent: $('sess-current'),
    sessBest: $('sess-best'),
    sessCount: $('sess-count'),
    sessMean: $('sess-mean'),

    btnCubeToggle: $('btn-cube-toggle'),
    btnTimesToggle: $('btn-times-toggle'),
    btnSettings: $('btn-settings'),
    btnExport: $('btn-export'),
    btnAbout: $('btn-about'),
    cubeWindow: $('cube-window'),
    timesWindow: $('times-window'),
    modalSettings: $('modal-settings'),
    modalAbout: $('modal-about'),
    optHoldDelay: $('opt-hold-delay')
  };

  // ---------- storage ----------

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* storage unavailable - ignore */
    }
  }

  function loadSolves() {
    var data = loadJSON(SOLVES_KEY, []);
    if (!Array.isArray(data)) return [];
    var clean = data.filter(function (n) {
      return typeof n === 'number' && isFinite(n) && n > 0;
    });
    return clean.length > 5000 ? clean.slice(-5000) : clean;
  }

  function saveSolves() {
    if (app.solves.length > 5000) app.solves = app.solves.slice(-5000);
    saveJSON(SOLVES_KEY, app.solves);
  }

  var settings = loadJSON(SETTINGS_KEY, {}) || {};

  var app = {
    solves: loadSolves(),
    cube: Cube.createSolved(),
    cubeMoves: [],
    pendingUndo: false,
    scrambleText: '',
    renderer: null,
    timer: null,
    touchHold: false
  };

  // ---------- timer ----------

  var lcd = new window.Lcd(el.timer);

  var timer = new Timer({
    holdDelay: 300,
    onUpdate: renderTimer,
    onFinish: function (ms) {
      app.solves.push(ms);
      saveSolves();
      renderStats();
      renderHistory();
    }
  });
  app.timer = timer;

  function renderTimer(t) {
    var text;
    if (t.state === 'running') text = formatTime(t.elapsed);
    else if (t.state === 'holding' || t.state === 'ready') text = formatTime(0);
    else text = formatTime(t.lastTime || 0);
    lcd.set(text);
    el.timer.dataset.state = t.state;
  }

  // ---------- stats ----------

  function formatAverage(times) {
    if (!times || !times.length) return '–';
    var sorted = times.slice().sort(function (a, b) { return a - b; });
    var trimmed = sorted.slice(1, -1);
    var sum = 0;
    for (var i = 0; i < trimmed.length; i++) sum += trimmed[i];
    return formatTime(sum / trimmed.length);
  }

  function meanOf(times) {
    if (!times.length) return '–';
    var sum = 0;
    for (var i = 0; i < times.length; i++) sum += times[i];
    return formatTime(sum / times.length);
  }

  function renderStats() {
    var solves = app.solves;
    var best = solves.length ? Math.min.apply(null, solves) : null;
    var last = solves.length ? solves[solves.length - 1] : null;
    var ao5 = solves.length >= 5 ? formatAverage(solves.slice(-5)) : '–';
    var ao12 = solves.length >= 12 ? formatAverage(solves.slice(-12)) : '–';

    el.statCount.textContent = String(solves.length);
    el.statBest.textContent = 'best: ' + (best === null ? '–' : formatTime(best));
    el.avgAo5.textContent = 'ao5: ' + ao5;
    el.avgAo12.textContent = 'ao12: ' + ao12;

    el.sessCurrent.textContent = last === null ? '-' : formatTime(last);
    el.sessBest.textContent = best === null ? '-' : formatTime(best);
    el.sessCount.textContent = solves.length + '/' + solves.length;
    el.sessMean.textContent = meanOf(solves);
    el.timesSummary.textContent = solves.length + (solves.length === 1 ? ' solve' : ' solves');
  }

  function renderHistory() {
    el.history.textContent = '';
    if (!app.solves.length) {
      var empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No solves yet';
      el.history.appendChild(empty);
      return;
    }
    var items = app.solves.slice(-100).reverse();
    items.forEach(function (ms, i) {
      var li = document.createElement('li');
      var idx = document.createElement('span');
      idx.className = 'solve-index';
      idx.textContent = '#' + (app.solves.length - i);
      var time = document.createElement('span');
      time.className = 'solve-time';
      time.textContent = formatTime(ms);
      li.appendChild(idx);
      li.appendChild(time);
      el.history.appendChild(li);
    });
  }

  function clearSolves() {
    if (!app.solves.length) return;
    if (!window.confirm('Clear all saved solves?')) return;
    app.solves = [];
    saveSolves();
    renderStats();
    renderHistory();
  }

  // ---------- virtual cube ----------

  app.renderer = new window.Renderer(el.canvas, app.cube, {
    onTurn: handleTurn,
    onMoveStart: handleMoveStart
  });

  function handleMoveStart(move) {
    if (app.pendingUndo) return;
    if (!el.autoTimer.checked) return;

    if (app.cube.scrambled && app.cubeMoves.length === 0 && app.timer.state === 'idle') {
      app.timer.startNow();
    }
    if (app.timer.state === 'running') {
      var shadow = Cube.clone(app.cube);
      Cube.turn(shadow, move.axis, move.layer, move.sign);
      if (Cube.isSolved(shadow)) app.timer.stop();
    }
  }

  function handleTurn(move) {
    var isUndo = app.pendingUndo;
    if (isUndo) {
      app.pendingUndo = false;
    } else {
      app.cubeMoves.push({
        axis: move.axis,
        layer: move.layer,
        sign: move.sign,
        notation: Cube.notationFor(move.axis, move.layer, move.sign) || '?'
      });
    }

    if (Cube.isSolved(app.cube)) {
      app.cube.scrambled = false;
      if (!isUndo && el.autoTimer.checked && app.timer.state === 'running') {
        app.timer.stop();
      }
    }
    renderCubeMeta();
  }

  function renderCubeMeta() {
    var solved = Cube.isSolved(app.cube);
    var status = el.cubeStatus;

    status.classList.remove('ok', 'busy', 'pop');
    if (solved) {
      status.textContent = 'Solved';
      status.classList.add('ok');
      void status.offsetWidth;
      status.classList.add('pop');
    } else if (app.cubeMoves.length > 0) {
      status.textContent = 'Solving…';
      status.classList.add('busy');
    } else {
      status.textContent = 'Scrambled';
      status.classList.add('busy');
    }

    el.moveCount.textContent = String(app.cubeMoves.length);
    el.moveHistory.textContent = '';
    app.cubeMoves.slice(-30).forEach(function (move) {
      var chip = document.createElement('span');
      chip.className = 'move-chip';
      chip.textContent = move.notation;
      el.moveHistory.appendChild(chip);
    });
    el.moveHistory.scrollLeft = el.moveHistory.scrollWidth;
    el.btnUndo.disabled = app.cubeMoves.length === 0;
  }

  function applyScrambleToCube(text) {
    if (!text) return;
    app.renderer.cancel();
    app.cube.cubies = Cube.createSolved().cubies;
    Cube.applyScramble(app.cube, text);
    app.cube.scrambled = !Cube.isSolved(app.cube);
    app.cubeMoves = [];
    app.pendingUndo = false;
    renderCubeMeta();
    app.renderer.requestRender();
  }

  function newScramble() {
    app.scrambleText = Cube.generateScramble(20);
    el.scramble.textContent = app.scrambleText;
    el.scrambleLen.textContent = Cube.parseScramble(app.scrambleText).length + ' moves';
    applyScrambleToCube(app.scrambleText);
  }

  function resetCube() {
    app.renderer.cancel();
    app.cube.cubies = Cube.createSolved().cubies;
    app.cube.scrambled = false;
    app.cubeMoves = [];
    app.pendingUndo = false;
    renderCubeMeta();
    app.renderer.requestRender();
  }

  function undoLast() {
    if (!app.cubeMoves.length) return;
    if (app.renderer.isBusy()) return;
    var last = app.cubeMoves[app.cubeMoves.length - 1];
    app.pendingUndo = true;
    if (!app.renderer.animateTurn(last.axis, last.layer, -last.sign)) {
      app.pendingUndo = false;
      return;
    }
    app.cubeMoves.pop();
    renderCubeMeta();
  }

  // ---------- scramble copy / export ----------

  function copyScramble() {
    if (!app.scrambleText) return;
    var flash = function () {
      var old = el.btnCopy.textContent;
      el.btnCopy.textContent = 'copied';
      setTimeout(function () { el.btnCopy.textContent = old; }, 1200);
    };
    var fallback = function () {
      var area = document.createElement('textarea');
      area.value = app.scrambleText;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        flash();
      } catch (err) {
        /* ignore */
      }
      area.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(app.scrambleText).then(flash, fallback);
    } else {
      fallback();
    }
  }

  function exportTimes() {
    var payload = {
      session: el.sessionName.value,
      exportedAt: new Date().toISOString(),
      solves: app.solves
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'cube-timer-times.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ---------- modals ----------

  function openModal(modal) { modal.hidden = false; }
  function closeModal(modal) { modal.hidden = true; }
  function closeAllModals() { el.modalSettings.hidden = true; el.modalAbout.hidden = true; }
  function anyModalOpen() { return !el.modalSettings.hidden || !el.modalAbout.hidden; }

  [el.modalSettings, el.modalAbout].forEach(function (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal(modal);
    });
    Array.prototype.forEach.call(modal.querySelectorAll('[data-close]'), function (btn) {
      btn.addEventListener('click', function () { closeModal(modal); });
    });
  });

  // ---------- options ----------

  function setAutoTimer(value) {
    el.autoTimer.checked = value;
    el.autoTimer2.checked = value;
    settings.autoTimer = value;
    saveJSON(SETTINGS_KEY, settings);
  }

  el.autoTimer.addEventListener('change', function () { setAutoTimer(el.autoTimer.checked); });
  el.autoTimer2.addEventListener('change', function () { setAutoTimer(el.autoTimer2.checked); });

  el.optHoldDelay.addEventListener('change', function () {
    var value = Math.max(0, Math.min(10000, parseInt(el.optHoldDelay.value, 10) || 300));
    timer.holdDelay = value;
    settings.holdDelay = value;
    saveJSON(SETTINGS_KEY, settings);
  });

  el.sessionName.addEventListener('input', function () {
    settings.sessionName = el.sessionName.value;
    saveJSON(SETTINGS_KEY, settings);
  });

  // ---------- keyboard ----------

  var CUBE_KEYS = ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'];

  function isTypingTarget(target) {
    if (!target) return false;
    var tag = target.tagName || '';
    return /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || !!target.isContentEditable;
  }

  function onKeyDown(e) {
    if (isTypingTarget(e.target)) return;
    if (e.isTrusted === false) return;

    if (anyModalOpen()) {
      if (e.key === 'Escape') closeAllModals();
      return;
    }

    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) timer.press();
      return;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      undoLast();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    var key = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (CUBE_KEYS.indexOf(key) !== -1) {
      e.preventDefault();
      var def = Cube.FACE_MOVES[key];
      var sign = e.shiftKey ? -def[2] : def[2];
      app.renderer.animateTurn(def[0], def[1], sign);
    }
  }

  function onKeyUp(e) {
    if (isTypingTarget(e.target)) return;
    if (e.isTrusted === false) return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      timer.release();
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // ---------- timer pointer (touch / click) ----------

  el.timer.addEventListener('pointerdown', function (e) {
    if (e.isTrusted === false) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    app.touchHold = true;
    timer.press();
  });

  window.addEventListener('pointerup', function () {
    if (!app.touchHold) return;
    app.touchHold = false;
    timer.release();
  });

  // ---------- buttons ----------

  el.btnScramble.addEventListener('click', newScramble);
  el.btnApply.addEventListener('click', function () { applyScrambleToCube(app.scrambleText); });
  el.btnCopy.addEventListener('click', copyScramble);
  el.btnUndo.addEventListener('click', undoLast);
  el.btnReset.addEventListener('click', resetCube);
  el.btnView.addEventListener('click', function () { app.renderer.resetView(); });
  el.btnClearHistory.addEventListener('click', clearSolves);
  el.btnClearSession.addEventListener('click', clearSolves);
  el.btnExport.addEventListener('click', exportTimes);
  el.btnSettings.addEventListener('click', function () { openModal(el.modalSettings); });
  el.btnAbout.addEventListener('click', function () { openModal(el.modalAbout); });
  el.btnCubeToggle.addEventListener('click', function () {
    el.cubeWindow.classList.toggle('hidden');
    app.renderer.requestRender();
  });
  el.btnTimesToggle.addEventListener('click', function () {
    el.timesWindow.classList.toggle('hidden');
  });

  // ---------- init ----------

  setAutoTimer(settings.autoTimer !== false);
  var holdDelay = Math.max(0, Math.min(10000, Number(settings.holdDelay) || 300));
  el.optHoldDelay.value = String(holdDelay);
  timer.holdDelay = holdDelay;
  el.sessionName.value = settings.sessionName || 'Session 1';

  renderTimer(timer);
  renderStats();
  renderHistory();
  newScramble();

  // Optional feature modules (js/features.js) hook into these.
  window.CT = {
    app: app,
    timer: timer,
    renderer: app.renderer,
    el: el,
    formatTime: formatTime
  };
})();
