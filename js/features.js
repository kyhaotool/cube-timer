/*
 * features.js - cube skins, rank progress, races vs bots and the algorithm book.
 * Loaded after app.js and hooks into the objects exposed on window.CT.
 */
(function () {
  'use strict';

  var CT = window.CT;
  if (!CT) return;

  var app = CT.app;
  var timer = CT.timer;
  var renderer = CT.renderer;
  var formatTime = CT.formatTime;

  var FEATURES_KEY = 'offline-cube-timer.features.v1';

  function loadFeatures() {
    try {
      var raw = localStorage.getItem(FEATURES_KEY);
      return raw ? JSON.parse(raw) || {} : {};
    } catch (err) {
      return {};
    }
  }

  function saveFeatures() {
    try {
      localStorage.setItem(FEATURES_KEY, JSON.stringify(features));
    } catch (err) {
      /* ignore */
    }
  }

  var features = loadFeatures();
  if (typeof features.bonusXp !== 'number') features.bonusXp = 0;

  // ---------- cube skins ----------

  var PALETTES = {
    classic: {
      label: 'Classic',
      body: '#0f1116',
      colors: { U: '#f4f4f4', D: '#ffd500', F: '#00a651', B: '#0051ba', R: '#c41e3a', L: '#ff8c1a' }
    },
    pastel: {
      label: 'Pastel',
      body: '#3a3340',
      colors: { U: '#fff6e5', D: '#ffe08a', F: '#a8e6b8', B: '#a9c8f5', R: '#f5a9a9', L: '#ffc9a1' }
    },
    neon: {
      label: 'Neon',
      body: '#05060a',
      colors: { U: '#f2f7ff', D: '#ffe600', F: '#00ff95', B: '#2f7bff', R: '#ff2d55', L: '#ff8c00' }
    },
    colorblind: {
      label: 'Colorblind',
      body: '#101010',
      colors: { U: '#ffffff', D: '#f0e442', F: '#009e73', B: '#0072b2', R: '#d55e00', L: '#e69f00' }
    },
    ocean: {
      label: 'Ocean',
      body: '#06263a',
      colors: { U: '#e8fbff', D: '#ffd166', F: '#06d6a0', B: '#118ab2', R: '#ef476f', L: '#ff9f1c' }
    }
  };

  var paletteSelect = document.getElementById('cube-palette');

  function setPalette(name, persist) {
    if (!PALETTES[name]) name = 'classic';
    renderer.setPalette(PALETTES[name]);
    if (paletteSelect) paletteSelect.value = name;
    if (persist) {
      features.palette = name;
      saveFeatures();
    }
  }

  if (paletteSelect) {
    Object.keys(PALETTES).forEach(function (name) {
      var option = document.createElement('option');
      option.value = name;
      option.textContent = PALETTES[name].label;
      paletteSelect.appendChild(option);
    });
    paletteSelect.addEventListener('change', function () { setPalette(paletteSelect.value, true); });
  }
  setPalette(features.palette || 'classic', false);

  // ---------- rank ----------

  var RANKS = [
    { name: 'Rookie', xp: 0 },
    { name: 'Bronze', xp: 200 },
    { name: 'Silver', xp: 600 },
    { name: 'Gold', xp: 1500 },
    { name: 'Platinum', xp: 3500 },
    { name: 'Diamond', xp: 7000 },
    { name: 'Master', xp: 14000 },
    { name: 'Grandmaster', xp: 25000 },
    { name: 'Legend', xp: 45000 }
  ];

  function solveXp(ms) {
    if (!isFinite(ms) || ms < 1000) return 0; // sub-second solves never count
    return Math.max(1, Math.round(500 / Math.max(3, ms / 1000)));
  }

  function totalXp() {
    var xp = features.bonusXp || 0;
    for (var i = 0; i < app.solves.length; i++) xp += solveXp(app.solves[i]);
    return xp;
  }

  function renderRank() {
    var xp = totalXp();
    var rank = RANKS[0];
    var next = null;
    for (var i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].xp) {
        rank = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    var nameEl = document.getElementById('rank-name');
    var xpEl = document.getElementById('rank-xp');
    var fill = document.getElementById('rank-fill');
    if (!nameEl || !xpEl || !fill) return;

    nameEl.textContent = rank.name;
    xpEl.textContent = next ? xp + ' / ' + next.xp + ' XP' : xp + ' XP';
    var pct = next ? 100 * (xp - rank.xp) / (next.xp - rank.xp) : 100;
    fill.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
  }

  // ---------- races vs bots ----------

  var BOT_NAMES = ['Ky', 'Minh', 'An', 'Linh', 'Duy', 'Ha', 'Phong', 'Trang'];
  var DIFFICULTY = {
    easy: [18000, 35000],
    normal: [12000, 20000],
    hard: [8000, 13000],
    insane: [5000, 8000]
  };

  var race = null;

  function randBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function shuffled(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function raceResultEl() { return document.getElementById('race-result'); }

  function newRace() {
    var modeEl = document.getElementById('race-mode');
    var diffEl = document.getElementById('race-difficulty');
    var mode = modeEl ? modeEl.value : '1v1';
    var range = DIFFICULTY[diffEl ? diffEl.value : 'normal'] || DIFFICULTY.normal;
    var names = shuffled(BOT_NAMES);

    var racers = [{
      name: 'You',
      isYou: true,
      team: mode === '2v2' ? 0 : null,
      time: null,
      progress: 0,
      display: '?'
    }];

    var botCount = mode === '1v1' ? 1 : 3;
    for (var i = 0; i < botCount; i++) {
      racers.push({
        name: names[i],
        isYou: false,
        team: mode === '2v2' ? (i === 0 ? 0 : 1) : null,
        time: Math.round(randBetween(range[0], range[1])),
        progress: 0,
        display: '?',
        done: false
      });
    }

    race = { mode: mode, racers: racers, started: false, finished: false };
    renderRaceLanes();
    if (raceResultEl()) raceResultEl().textContent = 'Press Space to start the race.';
  }

  function renderRaceLanes() {
    var lanes = document.getElementById('race-lanes');
    if (!lanes) return;
    lanes.textContent = '';
    if (!race) return;

    race.racers.forEach(function (racer) {
      var lane = document.createElement('div');
      lane.className = 'race-lane' + (racer.isYou ? ' you' : '');

      var name = document.createElement('span');
      name.className = 'race-name';
      name.textContent = racer.name + (race.mode === '2v2' && racer.team !== null ? ' (T' + (racer.team + 1) + ')' : '');

      var bar = document.createElement('div');
      bar.className = 'race-bar';
      var fill = document.createElement('div');
      fill.className = 'race-fill';
      bar.appendChild(fill);

      var time = document.createElement('span');
      time.className = 'race-time';
      time.textContent = racer.display;

      lane.appendChild(name);
      lane.appendChild(bar);
      lane.appendChild(time);
      lanes.appendChild(lane);

      racer._fill = fill;
      racer._time = time;
    });
  }

  function raceTick(t) {
    if (!race || race.finished || t.state !== 'running') return;
    if (!race.started) race.started = true;

    var elapsed = t.elapsed;
    var slowestBot = 0;
    race.racers.forEach(function (r) {
      if (!r.isYou) slowestBot = Math.max(slowestBot, r.time);
    });

    race.racers.forEach(function (r) {
      if (r.isYou) {
        r.progress = Math.min(1, elapsed / (slowestBot || 20000));
        r.display = formatTime(elapsed);
      } else {
        r.progress = Math.min(1, elapsed / r.time);
        if (elapsed >= r.time) {
          r.done = true;
          r.display = formatTime(r.time);
        }
      }
      if (r._fill) r._fill.style.width = (r.progress * 100).toFixed(1) + '%';
      if (r._time) r._time.textContent = r.display;
    });
  }

  function raceOnSolve(ms) {
    if (!race || race.finished || !race.started) return;
    race.finished = true;

    race.racers.forEach(function (r) {
      if (r.isYou) {
        r.time = ms;
        r.progress = 1;
        r.display = formatTime(ms);
      } else {
        r.progress = 1;
        r.display = formatTime(r.time);
      }
      if (r._fill) r._fill.style.width = '100%';
      if (r._time) r._time.textContent = r.display;
    });

    var resultEl = raceResultEl();
    var bonus = 0;

    if (race.mode === '2v2') {
      var totals = [0, 1].map(function (team) {
        return race.racers
          .filter(function (r) { return r.team === team; })
          .reduce(function (sum, r) { return sum + r.time; }, 0);
      });
      var yourTeam = race.racers[0].team;
      var won = totals[yourTeam] <= totals[1 - yourTeam];
      if (resultEl) {
        resultEl.textContent = (won ? 'Team ' + (yourTeam + 1) + ' wins!' : 'Team ' + (2 - yourTeam) + ' wins.') +
          ' Your team ' + formatTime(totals[yourTeam]) + ' vs ' + formatTime(totals[1 - yourTeam]);
      }
      bonus = won ? 25 : 0;
    } else {
      var place = 1 + race.racers.filter(function (r) { return r.time < ms; }).length;
      if (resultEl) {
        resultEl.textContent = 'You finished #' + place + ' of ' + race.racers.length + ' - ' + formatTime(ms) +
          (place === 1 ? ' - win!' : '');
      }
      bonus = place === 1 ? (race.mode === '1v1' ? 30 : 40) : place === 2 ? 15 : 0;
    }

    if (bonus > 0) {
      features.bonusXp += bonus;
      saveFeatures();
      renderRank();
      if (resultEl) resultEl.textContent += '  (+' + bonus + ' rank XP)';
    }
  }

  // ---------- algorithm book ----------

  function initAlgorithmBook() {
    var modal = document.getElementById('modal-algos');
    var listEl = document.getElementById('algo-list');
    var searchEl = document.getElementById('algo-search');
    var catEl = document.getElementById('algo-category');
    var openBtn = document.getElementById('btn-algos');
    if (!modal || !listEl || !searchEl || !catEl || !openBtn) return;

    var data = window.ALGORITHMS || [];
    var cats = [];
    data.forEach(function (a) { if (cats.indexOf(a.cat) === -1) cats.push(a.cat); });
    cats.forEach(function (cat) {
      var option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      catEl.appendChild(option);
    });

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
        return;
      }
      var area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } catch (err) { /* ignore */ }
      area.remove();
    }

    function renderList() {
      var q = searchEl.value.trim().toLowerCase();
      var cat = catEl.value;
      listEl.textContent = '';
      var shown = 0;

      data.forEach(function (a) {
        if (cat && a.cat !== cat) return;
        if (q && (a.name + ' ' + a.alg + ' ' + (a.note || '')).toLowerCase().indexOf(q) === -1) return;
        shown++;

        var item = document.createElement('div');
        item.className = 'algo-item';

        var head = document.createElement('div');
        head.className = 'algo-head';
        var name = document.createElement('span');
        name.className = 'algo-name';
        name.textContent = a.name;
        var catLabel = document.createElement('span');
        catLabel.className = 'algo-cat';
        catLabel.textContent = a.cat;
        head.appendChild(name);
        head.appendChild(catLabel);

        var alg = document.createElement('button');
        alg.type = 'button';
        alg.className = 'algo-alg';
        alg.textContent = a.alg;
        alg.title = 'Copy algorithm';
        alg.addEventListener('click', function () {
          copyText(a.alg);
          var old = alg.textContent;
          alg.textContent = 'copied!';
          setTimeout(function () { alg.textContent = old; }, 900);
        });

        item.appendChild(head);
        item.appendChild(alg);

        if (a.note) {
          var note = document.createElement('p');
          note.className = 'algo-note';
          note.textContent = a.note;
          item.appendChild(note);
        }
        listEl.appendChild(item);
      });

      if (!shown) {
        var empty = document.createElement('p');
        empty.className = 'algo-empty';
        empty.textContent = 'No algorithms found.';
        listEl.appendChild(empty);
      }
    }

    searchEl.addEventListener('input', renderList);
    catEl.addEventListener('change', renderList);
    renderList();

    openBtn.addEventListener('click', function () { modal.hidden = false; });
    Array.prototype.forEach.call(modal.querySelectorAll('[data-close]'), function (btn) {
      btn.addEventListener('click', function () { modal.hidden = true; });
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.hidden = true;
    });

    // keep the timer from reacting to keys while the book is open
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') {
        modal.hidden = true;
        e.preventDefault();
        return;
      }
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }

  // ---------- view hub ----------

  function initViewBar() {
    var main = document.querySelector('.main');
    if (!main) return;

    var bar = document.createElement('div');
    bar.className = 'viewbar';

    var toggles = [
      ['Timer', document.querySelector('.timer-area')],
      ['Cube', document.getElementById('cube-window')],
      ['Race', document.querySelector('.race-panel')],
      ['Times', document.getElementById('times-window')]
    ];

    toggles.forEach(function (pair) {
      var target = pair[1];
      if (!target) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'viewtab active';
      btn.textContent = pair[0];
      btn.addEventListener('click', function () {
        var hidden = target.classList.toggle('hidden');
        btn.classList.toggle('active', !hidden);
      });
      bar.appendChild(btn);
    });

    var book = document.createElement('button');
    book.type = 'button';
    book.className = 'viewtab';
    book.textContent = 'Book';
    book.addEventListener('click', function () {
      var modal = document.getElementById('modal-algos');
      if (modal) modal.hidden = false;
    });
    bar.appendChild(book);

    var mirror = document.createElement('a');
    mirror.className = 'viewtab';
    mirror.href = 'https://cstimer-offline.pages.dev/';
    mirror.target = '_blank';
    mirror.rel = 'noreferrer';
    mirror.textContent = 'csTimer 1:1';
    bar.appendChild(mirror);

    var skin = document.createElement('select');
    skin.className = 'mini-select';
    skin.setAttribute('aria-label', 'Skin');
    Object.keys(PALETTES).forEach(function (name) {
      var option = document.createElement('option');
      option.value = name;
      option.textContent = PALETTES[name].label;
      skin.appendChild(option);
    });
    skin.value = paletteSelect ? paletteSelect.value : 'classic';
    skin.addEventListener('change', function () {
      setPalette(skin.value, true);
      if (paletteSelect) paletteSelect.value = skin.value;
    });
    bar.appendChild(skin);

    main.insertBefore(bar, main.firstChild);

    if (paletteSelect) {
      paletteSelect.addEventListener('change', function () { skin.value = paletteSelect.value; });
    }
  }

  // ---------- hook into the timer ----------

  var stageEl = document.querySelector('.cube-stage');

  var previousTurn = renderer.onTurn;
  renderer.onTurn = function (move) {
    if (previousTurn) previousTurn(move);
    if (window.Cube && window.Cube.isSolved(app.cube)) renderer.burst();
  };

  var previousUpdate = timer.onUpdate;
  timer.onUpdate = function (t) {
    previousUpdate(t);
    raceTick(t);
    if (stageEl) stageEl.classList.toggle('running', t.state === 'running');
  };

  var previousFinish = timer.onFinish;
  timer.onFinish = function (ms) {
    previousFinish(ms);
    renderRank();
    raceOnSolve(ms);
  };

  ['btn-clear-history', 'btn-clear-session'].forEach(function (id) {
    var btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (app.solves.length === 0) {
        features.bonusXp = 0;
        saveFeatures();
      }
      renderRank();
    });
  });

  var raceBtn = document.getElementById('btn-race');
  if (raceBtn) raceBtn.addEventListener('click', newRace);

  initAlgorithmBook();
  initViewBar();
  renderRank();
})();
