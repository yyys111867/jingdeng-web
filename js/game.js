/* 《井灯 · 潮回 · 六井篇》主程序：渲染 / HUD / 输入 / 音频 / 存档（由 well.gd 移植，纯 HTML5 Canvas） */
(function () {
  'use strict';

  var W = 480, H = 270;
  var GOLD = '#ffc567', AQUA = '#5ff6d7', PALE = '#f5e8c9', MUTED = '#a5bec3', RED = '#ff836a', INK = '#081420', ICE = '#a9daff';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  var ROOMS = Dive.ROOMS;
  var WELL_COUNT = ROOMS.length;
  var SAVE_KEY = 'jingdeng-six-wells-v1';

  var run = new Dive(0);
  var paused = false;
  var finish = '';
  var playingTime = 0;
  var newRecord = false;
  var best = [0, 0, 0, 0, 0, 0];
  var fastest = [0, 0, 0, 0, 0, 0];
  var muted = false;
  var saveFailed = false;
  var mouseAim = false;
  var pointer = { x: 0, y: 0 };
  var hitFlash = 0;
  var flashes = [];
  var trail = [];
  var frames = [];
  var silhouettes = [];
  var held = { left: false, right: false, jump: false, down: false };
  var keys = {};
  var lastMode = '';
  var started = false;

  /* ---------- 小工具 ---------- */
  function hexRgb(c) {
    if (c.charAt(0) === '#') {
      return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    }
    var m = c.match(/\d+/g);
    return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  function rgba(c, a) {
    var p = hexRgb(c);
    return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')';
  }
  function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fposmod(x, y) { var r = x % y; return r < 0 ? r + y : r; }
  function roundi(v) { return Math.round(v); }
  function floori(v) { return Math.floor(v); }
  function softUI() { return document.body.classList.contains('touch'); }
  function menuOpen() { return paused || run.state !== 'play'; }

  function box(p, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(p.x) + x, Math.round(p.y) + y, w, h);
  }
  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function glow(p, radius, c, a) {
    var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    g.addColorStop(0, rgba(c, a));
    g.addColorStop(0.55, rgba(c, a * 0.36));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
  }
  var FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Hiragino Sans GB",sans-serif';
  function write(x, y, words, color, size, center) {
    size = size || 10;
    ctx.font = '600 ' + size + 'px ' + FONT;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = center ? 'center' : 'left';
    ctx.fillStyle = INK;
    ctx.fillText(words, x, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(words, x, y);
    ctx.textAlign = 'left';
  }

  /* ---------- 存档 ---------- */
  function loadRecords() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && d.best && d.fastest) {
          for (var i = 0; i < WELL_COUNT; i++) {
            best[i] = clampf(Number(d.best[i]) || 0, 0, 3);
            fastest[i] = Math.max(0, Number(d.fastest[i]) || 0);
          }
          muted = !!d.muted;
        }
      }
    } catch (e) { /* 隐私模式等：忽略，仅不保存 */ }
  }
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ best: best, fastest: fastest, muted: muted }));
      saveFailed = false;
    } catch (e) {
      saveFailed = true;
    }
  }

  /* ---------- 音频 ---------- */
  var bgm = new Audio('assets/jd-bgm.mp3');
  bgm.loop = true;
  bgm.volume = 0.32;
  bgm.preload = 'auto';
  var actx = null;
  var TONES = {
    jump: [240, 410, 0.10, 0.20], wick: [659, 990, 0.36, 0.45], fly: [340, 980, 0.2, 0.45],
    freeze: [1160, 540, 0.51, 0.45], land: [900, 740, 0.12, 0.45], break: [820, 320, 0.27, 0.45],
    home: [523, 1046, 0.62, 0.45], hit: [168, 60, 0.24, 0.45], lost: [330, 68, 0.65, 0.45]
  };
  function armAudio() {
    if (!actx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) actx = new AC();
      } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    if (!muted && bgm.paused) { var p = bgm.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function chime(name) {
    var t = TONES[name];
    if (!t || !actx || muted) return;
    var t0 = actx.currentTime;
    var dur = t[2];
    var gain = actx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.55 * t[3], t0 + Math.min(0.02, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    gain.connect(actx.destination);
    [[1, 1], [2.01, 0.26]].forEach(function (h) {
      var o = actx.createOscillator();
      var og = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(t[0] * h[0], t0);
      o.frequency.linearRampToValueAtTime(t[1] * h[0], t0 + dur);
      og.gain.value = h[1];
      o.connect(og); og.connect(gain);
      o.start(t0); o.stop(t0 + dur + 0.02);
    });
  }
  function setMuted(v) {
    muted = v;
    if (muted) bgm.pause(); else { var p = bgm.play(); if (p && p.catch) p.catch(function () {}); }
    save();
  }

  /* ---------- 流程 ---------- */
  function restart(level) {
    run = new Dive(level);
    paused = false;
    trail.length = 0;
    flashes.length = 0;
    hitFlash = 0;
    newRecord = false;
    finish = '';
    mouseAim = false;
    for (var k in held) held[k] = false;
    if (run.hasSeal()) {
      run.hint('取芯后碰冰印，潮水和水鬼停 4 秒' + (level === 5 ? '   ·   留意空中侧风' : ''), 3.5);
    } else if (level === 4) {
      run.hint('风会改变跳跃落点，看风向借力过井', 3.5);
    }
  }
  function nextWell() {
    if (finish === 'chapter') return 3;
    if (run.level + 1 < WELL_COUNT) return run.level + 1;
    return Math.max(0, best.indexOf(0));
  }
  function firstClear() { return best[0] > 0 && best[1] > 0 && best[2] > 0; }
  function settle() {
    var i = run.level;
    var firstDone = firstClear();
    var allDone = best.indexOf(0) < 0;
    var perfect = Math.min.apply(null, best) === 3;
    newRecord = run.loot > best[i] || (run.loot === best[i] && (fastest[i] <= 0 || run.elapsed < fastest[i]));
    if (newRecord) { best[i] = run.loot; fastest[i] = run.elapsed; save(); }
    if (best.indexOf(0) < 0 && (!allDone || i === WELL_COUNT - 1 || (!perfect && Math.min.apply(null, best) === 3))) {
      finish = 'all';
    } else if (firstClear() && (!firstDone || i === 2)) {
      finish = 'chapter';
    }
    playingTime = 0;
  }
  function continueAction() {
    if (paused || run.state === 'play') return;
    if (run.state === 'lost') restart(run.level);
    else if (finish === 'all') paused = true;
    else restart(nextWell());
  }
  function statusLine() {
    if (best.indexOf(0) < 0) {
      return Math.min.apply(null, best) === 3 ? '已通关   ·   十八芯齐明' : '已通关   ·   六井归灯';
    }
    if (firstClear()) {
      return best[0] + best[1] + best[2] === 9 ? '上篇已通关   ·   九芯齐明' : '上篇已通关';
    }
    return '已过 ' + (WELL_COUNT - best.filter(function (v) { return v === 0; }).length) + ' / ' + WELL_COUNT + ' 关';
  }

  /* ---------- 输入辅助 ---------- */
  function dirX() {
    var k = keys['KeyD'] || keys['ArrowRight'] || keys['KeyA'] || keys['ArrowLeft'];
    return (keys['KeyD'] || keys['ArrowRight'] || held.right ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] || held.left ? 1 : 0);
  }
  function dirVec() {
    return {
      x: dirX(),
      y: (keys['KeyS'] || keys['ArrowDown'] || held.down ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0)
    };
  }
  function jumpHeld() { return !!(keys['Space'] || held.jump); }
  function hoveredLamp() {
    var nearest = -1, distance = 27.0;
    for (var i = 0; i < run.hooks.length; i++) {
      var dx = pointer.x - run.hooks[i].x, dy = pointer.y - (run.hooks[i].y - 17);
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < distance) { distance = d; nearest = i; }
    }
    return nearest;
  }
  function aim() {
    if (mouseAim) { var h = hoveredLamp(); if (h >= 0) return h; }
    return run.aim(dirVec());
  }
  function cardAt(x, y) {
    for (var i = 0; i < WELL_COUNT; i++) {
      var cx = 61 + (i % 3) * 122;
      var cy = 61 + Math.floor(i / 3) * 60;
      if (x >= cx && x < cx + 114 && y >= cy && y < cy + 53) return i;
    }
    return -1;
  }
  function zonePress(z) {
    switch (z) {
      case 'left': case 'right': mouseAim = false; held[z] = true; break;
      case 'jump': run.buffered = 0.125; held.jump = true; break;
      case 'down': mouseAim = false; run.drop(); held.down = true; break;
      case 'act':
        if (!menuOpen()) { run.use(); if (run.state === 'safe') settle(); }
        break;
      case 'fly': run.hook(aim()); break;
      case 'pause': paused = true; break;
      case 'm_continue': if (paused) paused = false; else continueAction(); break;
      case 'm_retry': restart(run.level); break;
      case 'm_menu': paused = !paused; break;
    }
  }
  function zoneRelease(z) {
    if (z === 'left' || z === 'right' || z === 'jump' || z === 'down') held[z] = false;
  }
  window.__jdPress = function (z) { armAudio(); zonePress(z); };
  window.__jdDbg = function () { return { x: run.pos.x, y: run.pos.y, lvl: run.level, loot: run.loot, state: run.state, paused: paused, finish: finish, best: best.slice(), fastest: fastest.slice(), clock: run.clock }; };
  window.__jdRelease = function (z) { zoneRelease(z); };

  /* ---------- 键盘 ---------- */
  var KEY_ACTIONS = {
    KeyM: function () { setMuted(!muted); },
    KeyR: function () { restart(run.level); },
    Escape: function () { paused = !paused; }
  };
  window.addEventListener('keydown', function (e) {
    armAudio();
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    var c = e.code;
    if (c === 'KeyM') { setMuted(!muted); return; }
    if (c === 'KeyR') { restart(run.level); return; }
    if (c === 'Escape') { paused = !paused; return; }
    if (paused || run.state !== 'play') {
      if (/^Digit[1-6]$/.test(c)) { var idx = Number(c.slice(5)) - 1; if (idx < WELL_COUNT) restart(idx); return; }
      if (!paused && (c === 'KeyE' || c === 'Enter' || c === 'Space')) continueAction();
      return;
    }
    if (c === 'Space') { run.buffered = 0.125; return; }
    if (c === 'ArrowDown' || c === 'KeyS') { mouseAim = false; run.drop(); return; }
    if (c === 'KeyE') { run.use(); if (run.state === 'safe') settle(); return; }
    if (c === 'KeyF') { run.hook(aim()); return; }
    if (['KeyA', 'KeyD', 'KeyW', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].indexOf(c) >= 0) mouseAim = false;
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; for (var k in held) held[k] = false; if (started && !paused && run.state === 'play') paused = true; });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && started && !paused && run.state === 'play') paused = true;
  });

  /* ---------- 画布指针（点青灯 / 点选关卡片） ---------- */
  function toLogical(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * W,
      y: (e.clientY - r.top) / r.height * H
    };
  }
  canvas.addEventListener('pointerdown', function (e) {
    armAudio();
    if (e.button !== undefined && e.button !== 0) return;
    var p = toLogical(e);
    if (paused) {
      var c = cardAt(p.x, p.y);
      if (c >= 0) { restart(c); return; }
    }
    if (!menuOpen()) {
      pointer = p;
      mouseAim = true;
      var h = hoveredLamp();
      if (h >= 0) run.hook(h);
    }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = toLogical(e);
    var dx = p.x - pointer.x, dy = p.y - pointer.y;
    pointer = p;
    if (dx * dx + dy * dy > 1) mouseAim = true;
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------- 物理（固定 60Hz） ---------- */
  function step(dt) {
    if (!paused) {
      playingTime += dt;
      run.tick(dt, dirX(), jumpHeld());
      if (run.target >= 0) trail.unshift({ x: run.pos.x, y: run.pos.y });
      else if (trail.length) trail.pop();
      if (trail.length > 8) trail.pop();
      for (var i = 0; i < flashes.length; i++) flashes[i].age += dt;
      while (flashes.length && flashes[0].age > 0.45) flashes.shift();
      hitFlash = Math.max(0, hitFlash - dt);
      for (var k = 0; k < run.effects.length; k++) {
        var cue = run.effects[k];
        chime(cue);
        if (cue === 'hit') hitFlash = 0.26;
        if (cue !== 'jump') {
          var color = (cue === 'wick' || cue === 'home') ? GOLD : ((cue === 'hit' || cue === 'lost') ? RED : AQUA);
          flashes.push({ origin: { x: run.pos.x, y: run.pos.y - 9 }, age: 0, color: color });
        }
      }
      run.effects.length = 0;
    }
  }

  /* ---------- 绘制：门 / 灯 / 火 / 角色 / 鬼 ---------- */
  function drawGate() {
    var p = run.home;
    var c = run.loot ? GOLD : MUTED;
    glow({ x: p.x, y: p.y - 12 }, 34, c, 0.4);
    box(p, -12, -28, 24, 28, '#142531');
    box(p, -8, -24, 16, 22, '#080f1b');
    [ -12, 9 ].forEach(function (x) {
      box(p, x, -26, 3, 26, '#995739');
      box(p, x, -26, 1, 26, GOLD);
    });
    box(p, -16, -29, 32, 4, '#754234');
    box(p, -17, -30, 34, 1, c);
    box(p, -14, -2, 28, 2, c);
    if (run.loot) {
      glow({ x: p.x, y: p.y - 16 }, 26, GOLD, 0.65);
      for (var i = 0; i < 3; i++) {
        var qy = p.y - 8 - i * 5 - roundi(Math.sin(run.clock * 5));
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x - 4, qy + 3); ctx.lineTo(p.x, qy); ctx.lineTo(p.x + 4, qy + 3);
        ctx.stroke();
      }
    } else {
      write(p.x, p.y - 9, '归', PALE, 11, true);
    }
  }

  function drawLantern(i, selected) {
    var h = run.hooks[i];
    box(h, 0, -19, 2, 19, '#856044');
    box(h, -4, -2, 10, 2, '#9c7451');
    var p = { x: h.x, y: h.y - 18 };
    var lit = !run.spent[i] && p.y + 8 < run.water;
    var near = run.can_hook(i);
    var c = lit ? (near ? AQUA : '#55a9ac') : '#3c4a4e';
    if (lit) { glow(p, 22 + 2 * Math.sin(run.clock * 4 + i), c, near ? 0.62 : 0.26); }
    box(p, -5, -5, 11, 10, INK);
    box(p, -4, -4, 9, 8, c);
    box(p, -3, -6, 7, 2, '#af8661');
    box(p, -3, 4, 7, 2, '#af8661');
    if (lit) {
      box(p, -1, -3, 3, 6, near ? PALE : MUTED);
      box(p, 0, 6, 1, 3, c);
    }
    if (selected && lit) {
      [ -1, 1 ].forEach(function (side) {
        box(p, side * 8, -4, 1, 8, c);
        box(p, side * 7, -5, 1, 1, c);
        box(p, side * 7, 4, 1, 1, c);
      });
    }
  }

  function drawFlame(p, c) {
    glow(p, 26, c, 0.68);
    box(p, -5, -1, 11, 5, c);
    box(p, -4, -4, 9, 9, c);
    box(p, -2, -7, 5, 13, c);
    box(p, 0, -10, 2, 4, c);
    box(p, -2, -1, 5, 5, '#fff8bf');
    box(p, 0, -4, 2, 5, '#ffffff');
    for (var k = 0; k < 4; k++) {
      var offset = fposmod(run.clock * 9 + k * 4.5, 18.0);
      box(p, roundi(Math.sin(k * 2.7 + offset * 0.21) * 6), -roundi(offset) - 4, 1, 1, c);
    }
  }

  function drawPlayer() {
    var p = { x: roundi(run.pos.x), y: roundi(run.pos.y) };
    var frame = Math.floor(run.clock * 2.5) % 2;
    if (!run.grounded) frame = run.target >= 0 ? 8 : (run.velocity.y < 0 ? 7 : 9);
    else if (Math.abs(run.velocity.x) > 0.1) frame = [2, 3, 4, 3][Math.floor(run.clock * 10) % 4];
    for (var i = 0; i < trail.length; i++) {
      glow({ x: trail[i].x, y: trail[i].y - 10 }, 14, AQUA, 0.37 - 0.035 * i);
    }
    glow({ x: p.x, y: p.y - 11 }, 29, GOLD, 0.36);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(run.facing, 1);
    var offsets = [[-1, 0], [1, 0], [0, 1], [0, -1]];
    var offC = [[-8, -24]];
    for (var oi = 0; oi < offsets.length; oi++) {
      ctx.drawImage(silhouettes[frame], -8 + offsets[oi][0], -24 + offsets[oi][1]);
    }
    ctx.drawImage(frames[frame], -8, -24);
    ctx.restore();
    for (var l = 0; l < run.loot; l++) {
      var q = {
        x: p.x + (-run.facing) * (11 + l * 6),
        y: p.y - 15 + roundi(Math.sin(run.clock * 5 + l) * 2)
      };
      glow(q, 9, GOLD, 0.8);
      box(q, -1, -2, 3, 5, GOLD);
      box(q, 0, -1, 1, 3, PALE);
    }
  }

  function drawGhost() {
    if (!run.loot || run.sleeping > 0.8) return;
    var p = { x: roundi(run.shade.x), y: roundi(run.shade.y) };
    glow(p, 30, RED, 0.65);
    if (run.sleeping > 0) {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9 + run.sleeping * 15, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    for (var i = 0; i < 6; i++) box(p, -9 + i * 3, 1, 3, 6 + roundi(3 * Math.sin(run.clock * 9 + i * 2)), '#963848');
    box(p, -9, -3, 18, 8, '#bf4451');
    box(p, -7, -7, 14, 8, RED);
    box(p, -5, -9, 10, 3, RED);
    box(p, -7, -4, 14, 8, '#280f27');
    [ -5, 2 ].forEach(function (x) { box(p, x, -2, 3, 3, '#ffbc89'); });
  }

  function drawWeather() {
    if (run.wind !== 0) {
      var side = Math.sign(run.wind);
      for (var i = 0; i < 10; i++) {
        var x = fposmod(71 * i + run.clock * (77 + i * 8), 480);
        var y = 41 + (i * 51) % 176 + Math.sin(run.clock * 3 + i) * 4;
        var p = { x: roundi(side > 0 ? x : 480 - x), y: roundi(y) };
        box(p, 0, 0, 9 + i % 5, 1, rgba(ICE, 0.27));
        box(p, side > 0 ? 9 : 0, 0, 3, 1, rgba(PALE, 0.48));
      }
    }
    if (!run.hasSeal() || run.seal_used) return;
    var mark = { x: run.seal.x, y: run.seal.y - 13 + roundi(Math.sin(run.clock * 4)) };
    var c = run.loot > 0 ? ICE : '#7098b4';
    glow(mark, 24, c, 0.7);
    box(run.seal, -10, -2, 21, 2, c);
    ctx.strokeStyle = c;
    ctx.lineWidth = 1;
    for (var n = 0; n < 6; n++) {
      var ang = -Math.PI / 2 + Math.PI * 2 * n / 6;
      var ox = Math.cos(ang), oy = Math.sin(ang);
      ctx.beginPath();
      ctx.moveTo(mark.x, mark.y);
      ctx.lineTo(roundi(mark.x + ox * 9), roundi(mark.y + oy * 9));
      ctx.stroke();
      [ -1, 1 ].forEach(function (s) {
        var bx = mark.x + ox * 5, by = mark.y + oy * 5;
        var rx = ox * Math.cos(s * Math.PI / 3) - oy * Math.sin(s * Math.PI / 3);
        var ry = ox * Math.sin(s * Math.PI / 3) + oy * Math.cos(s * Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(roundi(bx), roundi(by));
        ctx.lineTo(roundi(bx + rx * 4), roundi(by + ry * 4));
        ctx.stroke();
      });
    }
    box(mark, -1, -1, 3, 3, '#ffffff');
  }

  function diamonds(x, y, n) {
    for (var j = 0; j < 3; j++) {
      var p = { x: x + j * 12, y: y };
      var c = n > j ? GOLD : '#47606b';
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 5); ctx.lineTo(p.x + 4, p.y); ctx.lineTo(p.x, p.y + 5); ctx.lineTo(p.x - 4, p.y);
      ctx.closePath(); ctx.fill();
      if (n > j) box(p, -1, -2, 1, 3, PALE);
    }
  }

  function frameBox(x, y, w, h, c) {
    rect(x, y, w, h, INK);
    ctx.strokeStyle = rgba(c, 0.28); ctx.lineWidth = 1;
    ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    ctx.strokeStyle = rgba(c, 0.7);
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]].forEach(function (q) {
      box({ x: q[0], y: q[1] }, -2, -2, 5, 5, c);
    });
  }

  /* ---------- HUD 与面板 ---------- */
  function hud() {
    var i = run.level;
    rect(0, 0, 480, 24, INK);
    rect(0, 23, 480, 1, '#36555b');
    write(9, 16, '井 灯', GOLD, 13);
    write(52, 16, ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + WELL_COUNT).slice(-2) + '    ' + ROOMS[i].name, PALE, 11);
    write(153, 16, '灯芯', MUTED, 10);
    diamonds(183, 12, run.loot);
    if (run.frost > 0) write(229, 16, '冰封  ' + run.frost.toFixed(1) + ' 秒', ICE, 11);
    else if (run.loot) write(229, 16, '涨潮  ' + run.elapsed.toFixed(1) + ' 秒', RED, 11);
    else write(229, 16, '取芯才会涨水', AQUA, 10);
    if (run.wind !== 0) write(307, 16, run.wind > 0 ? '风向 →' : '← 风向', ICE, 11);
    write(363, 16, '最佳 ' + best[i] + '/3', MUTED, 10);
    if (!softUI()) write(426, 16, 'Esc 选关', MUTED, 10);
    rect(0, 249, 480, 21, INK);
    rect(0, 249, 480, 1, '#345059');
    if (paused || run.state !== 'play') { panel(); return; }
    var action = '';
    if (run.at_home() && run.loot) action = 'E  带回 ' + run.loot + ' 枚灯芯';
    else if (run.near_wick() >= 0) action = run.loot ? 'E  取灯芯   ·   水涨得更快' : 'E  取灯芯   ·   唤醒潮水';
    else if (run.note_time > 0) action = run.note;
    if (action) write(240, 264, action, GOLD, 11, true);
    else if (softUI()) { /* 虚拟按键已提示 */ }
    else if (run.loot) write(240, 264, '回到' + (run.home.x < 200 ? '左上' : '右上') + '井口按 E 撤离    ·    借灯飞跃能撞散水鬼', PALE, 11, true);
    else write(240, 264, 'A D 移动    空格 跳    S 下落    E 取芯 / 回井    F 或点击青灯飞跃 · 每盏一次', PALE, 11, true);
  }

  function selectPanel() {
    frameBox(42, 24, 396, 222, AQUA);
    write(61, 49, '选 关', PALE, 15);
    write(240, 48, statusLine(), GOLD, 12, true);
    var total = best.reduce(function (a, b) { return a + b; }, 0);
    write(367, 48, ('0' + total).slice(-2) + ' / 18 芯', MUTED, 10);
    for (var i = 0; i < WELL_COUNT; i++) {
      var x = 61 + (i % 3) * 122;
      var y = 61 + Math.floor(i / 3) * 60;
      var c = i === run.level ? AQUA : '#47606b';
      rect(x, y, 114, 53, '#122635');
      ctx.strokeStyle = c; ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, 113, 52);
      write(x + 8, y + 18, (i + 1) + '    ' + ROOMS[i].name, PALE, 12);
      write(x + 76, y + 18, best[i] ? '已过关' : '未过关', best[i] ? GOLD : MUTED, 10);
      diamonds(x + 13, y + 36, best[i]);
      write(x + 58, y + 40, best[i] ? fastest[i].toFixed(2) + ' 秒' : '—', MUTED, 10);
    }
    if (!softUI()) {
      write(240, 197, '按 1 至 6 开始对应关卡    ·    每井带回一枚即可过关', PALE, 11, true);
      write(240, 220, 'Esc 返回      R 重试本井      F11 全屏      M ' + (muted ? '开声音' : '静音'), AQUA, 11, true);
    }
  }

  function finale() {
    var full = finish === 'all';
    var n = full ? WELL_COUNT : 3;
    var total = 0;
    for (var j = 0; j < n; j++) total += best[j];
    frameBox(47, 26, 386, 218, GOLD);
    for (var k = 0; k < 38; k++) {
      var px = 53 + (k * 71) % 372;
      var py = 232 - fposmod(playingTime * (6 + k % 7) + k * 51, 196);
      box({ x: px, y: py }, 0, 0, 1, 1, rgba(GOLD, 0.3 + 0.23 * Math.sin(playingTime * 3 + k)));
    }
    glow({ x: 240, y: 69 }, 92, GOLD, 0.14);
    write(240, 49, '井  灯     ·     潮  回', GOLD, 11, true);
    write(240, 79, full ? '恭喜通关' : '上篇已通关', PALE, 23, true);
    var title = full ? '六井归灯' : '三井归灯';
    if (total === n * 3) title = full ? '十八芯齐明   ·   全收集' : '九芯齐明   ·   上篇全收集';
    write(240, 100, title + '     ' + total + ' / ' + (n * 3), GOLD, 12, true);
    for (var m = 0; m < n; m++) {
      var x = 240 + Math.round((m - (n - 1) / 2.0) * 58);
      var p = { x: x, y: 130 + Math.sin(playingTime * 2 + m) * 1.5 };
      glow(p, 22, GOLD, 0.7);
      box(p, -8, -7, 17, 15, '#c36132');
      box(p, -6, -8, 13, 17, GOLD);
      box(p, -2, -8, 5, 17, PALE);
      [ -11, 8 ].forEach(function (edge) { box(p, -6, edge, 13, 3, '#a06a40'); });
      box(p, 0, 11, 1, 5, GOLD);
      write(x, 162, ROOMS[m].name, PALE, 11, true);
      diamonds(x - 12, 173, best[m]);
    }
    write(240, 199, ROOMS[run.level].name + '   带回 ' + run.loot + ' 枚   ·   ' + run.elapsed.toFixed(2) + ' 秒', MUTED, 11, true);
    if (!softUI()) write(240, 225, full ? 'E 选关     R 重试本井' : 'E 进入下篇     Esc 选关     R 重试本井', AQUA, 12, true);
  }

  function panel() {
    rect(0, 0, 480, 270, rgba(INK, 0.74));
    if (saveFailed) write(240, 263, '成绩保存失败，请检查浏览器是否允许本地存储', RED, 10, true);
    if (paused) { selectPanel(); return; }
    if (finish !== '') { finale(); return; }
    var won = run.state === 'safe';
    var c = won ? GOLD : RED;
    frameBox(71, 58, 338, 154, c);
    write(240, 87, won ? ROOMS[run.level].name + '  ·  已通关' : '潮水吞没了灯火', c, 17, true);
    if (won) {
      write(240, 115, '带回 ' + run.loot + ' 枚    ·    ' + run.elapsed.toFixed(2) + ' 秒', PALE, 13, true);
      write(240, 138, (newRecord ? '新纪录    ' : '') + '本井最佳 ' + best[run.level] + ' 枚    ' + fastest[run.level].toFixed(2) + ' 秒', MUTED, 11, true);
      write(240, 160, statusLine(), GOLD, 11, true);
      if (!softUI()) write(240, 190, 'E 进入' + ROOMS[nextWell()].name + '      R 重试本井      Esc 选关', AQUA, 11, true);
    } else {
      write(240, 124, '未送回的灯芯留在井底', PALE, 12, true);
      write(240, 150, '给回程留一盏青灯，或借飞跃撞散水鬼。', MUTED, 11, true);
      if (!softUI()) write(240, 186, 'E 再试一次      Esc 选关', AQUA, 12, true);
    }
  }

  /* ---------- 主绘制 ---------- */
  function draw() {
    var t = run.clock;
    WellArt.paintBack(ctx, run.slabs, t, run.loot / 3.0, run.level);
    drawWeather();
    drawGate();
    var aimIdx = run.target < 0 ? aim() : -1;
    if (run.can_hook(aimIdx)) {
      var from = { x: run.pos.x, y: run.pos.y - 13 };
      var to = { x: run.hooks[aimIdx].x, y: run.hooks[aimIdx].y - 20 };
      for (var i = 1; i < 14; i++) {
        var u = (i + fposmod(t * 3, 1)) / 14.0;
        box({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u }, 0, 0, 1, 1, rgba(AQUA, 0.65));
      }
    }
    for (var h = 0; h < run.hooks.length; h++) drawLantern(h, h === aimIdx);
    for (var w = 0; w < run.wicks.length; w++) {
      if (run.found[w]) continue;
      var wk = run.wicks[w];
      box(wk, -6, -3, 13, 3, '#805038');
      box(wk, -5, -4, 11, 1, GOLD);
      if (wk.y - 10 < run.water) drawFlame({ x: wk.x, y: wk.y - 12 - roundi(2 * Math.sin(t * 4 + w)) }, GOLD);
    }
    drawPlayer();
    WellArt.paintWater(ctx, run.water, t, run.level);
    if (run.frost > 0) {
      box({ x: 0, y: run.water }, 0, -1, 480, 3, ICE);
      box({ x: 0, y: run.water }, 0, 2, 480, 6, rgba(ICE, 0.35));
    }
    drawGhost();
    if (run.frost > 0 && run.sleeping <= 0.8) {
      var sr = { x: roundi(run.shade.x) - 11, y: roundi(run.shade.y) - 12, w: 22, h: 25 };
      rect(sr.x, sr.y, sr.w, sr.h, rgba(ICE, 0.42));
      ctx.strokeStyle = ICE; ctx.lineWidth = 1;
      ctx.strokeRect(sr.x + 0.5, sr.y + 0.5, sr.w - 1, sr.h - 1);
    }
    for (var f = 0; f < flashes.length; f++) {
      var fx = flashes[f];
      var u = fx.age / 0.45;
      for (var p = 0; p < 16; p++) {
        var ang = p * Math.PI * 2 / 16;
        var q = {
          x: fx.origin.x + Math.cos(ang) * Math.sqrt(u) * (14 + p % 3 * 5),
          y: fx.origin.y + Math.sin(ang) * Math.sqrt(u) * (14 + p % 3 * 5) + u * u * 8
        };
        box(q, 0, 0, 2, 2, rgba(fx.color, 1 - u));
      }
    }
    if (hitFlash > 0) rect(0, 0, 480, 270, rgba(RED, hitFlash));
    hud();
  }

  /* ---------- 主循环 ---------- */
  var last = 0, acc = 0;
  var STEP = 1 / 60;
  function setMode() {
    var mode = paused ? 'paused' : (run.state !== 'play' ? 'menu' : 'play');
    if (mode !== lastMode) {
      lastMode = mode;
      document.body.dataset.mode = mode;
      var btn = document.getElementById('m_menu_btn');
      if (btn) btn.textContent = mode === 'paused' ? '返回' : '选关';
    }
  }
  function frame(now) {
    if (!started) return;
    if (!last) last = now;
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    var guard = 0;
    while (acc >= STEP && guard < 6) {
      step(STEP);
      acc -= STEP;
      guard++;
    }
    if (guard >= 6) acc = 0;
    draw();
    setMode();
    requestAnimationFrame(frame);
  }

  /* ---------- 启动 ---------- */
  function loadImage(src) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = src;
    });
  }
  function makeSilhouette(im) {
    var c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    var cx = c.getContext('2d');
    cx.drawImage(im, 0, 0);
    cx.globalCompositeOperation = 'source-in';
    cx.fillStyle = 'rgba(15,20,41,0.88)';
    cx.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function boot() {
    loadRecords();
    var jobs = [];
    for (var i = 0; i < 10; i++) jobs.push(loadImage('assets/player_0' + i + '.png'));
    Promise.all(jobs).then(function (imgs) {
      frames = imgs.map(function (im) { return im || document.createElement('canvas'); });
      silhouettes = frames.map(function (im) { return im.width ? makeSilhouette(im) : document.createElement('canvas'); });
      var overlay = document.getElementById('loading');
      if (overlay) overlay.classList.add('hidden');
      started = true;
      // 起始逻辑（对应 well.gd _ready）
      var next = best.indexOf(0);
      if (next > 0) {
        restart(next);
        if (next === 3) run.hint('上篇已通关   ·   取芯后碰冰印，可冰封潮水与水鬼 4 秒', 4.5);
      } else if (next === -1) {
        paused = true;
      }
      lastMode = '';
      setMode();
      requestAnimationFrame(frame);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
