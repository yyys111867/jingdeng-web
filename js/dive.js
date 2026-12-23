/* 《井灯 · 潮回 · 六井篇》规则层（纯 JS，无 DOM 依赖；由 dive.gd 逐条移植） */
(function (global) {
  'use strict';

  var REACH = 158.0;
  var JUMP = 302.0;
  var GRAVITY = 920.0;
  var FREEZE_DURATION = 4.0;
  var SEAL_RADIUS = 13.0;
  var WIND_PHASE = 2.6;

  var ROOMS = [
    {
      name: '苔井', home: 38, speed: 6.0,
      rows: [[15,62,110],[169,62,92],[347,62,116],
        [77,102,116],[233,102,94],[376,102,73],
        [16,142,80],[151,142,114],[314,142,117],
        [63,182,119],[228,182,109],[379,182,84],
        [14,222,452]],
      hooks: [[91,62],[273,102],[418,62],[191,142],[102,182],[324,142]],
      wicks: [[167,102],[392,142],[221,222]]
    },
    {
      name: '悬桥', home: 442, speed: 7.0,
      rows: [[344,62,121],[163,62,116],[16,62,84],
        [240,102,91],[76,102,90],[391,102,70],
        [20,142,72],[139,142,76],[291,142,89],
        [64,182,80],[178,182,108],[336,182,125],
        [16,222,448]],
      hooks: [[369,62],[197,62],[101,102],[307,142],[419,182],[184,182]],
      wicks: [[49,62],[371,182],[70,222]]
    },
    {
      name: '沉钟', home: 38, speed: 8.0,
      rows: [[14,62,93],[211,62,70],[370,62,94],
        [107,102,68],[290,102,53],[404,102,52],
        [23,142,74],[183,142,55],[336,142,70],
        [91,182,78],[234,182,54],[414,182,52],
        [16,222,448]],
      hooks: [[82,62],[252,62],[140,102],[375,142],[263,182],[436,182]],
      wicks: [[427,62],[59,142],[354,222]]
    },
    {
      name: '霜泉', home: 38, speed: 7.0, seal: [301,222],
      rows: [[14,62,111],[200,62,81],[387,62,76],
        [106,102,96],[279,102,74],[378,102,86],
        [33,142,78],[152,142,104],[315,142,119],
        [67,182,90],[206,182,89],[368,182,92],
        [16,222,448]],
      hooks: [[93,62],[301,102],[444,102],[213,142],[240,182],[337,142]],
      wicks: [[177,142],[414,102],[277,222]]
    },
    {
      name: '风窟', home: 442, speed: 7.5, wind: 30.0,
      rows: [[13,62,86],[173,62,79],[365,62,100],
        [39,102,91],[222,102,102],[326,102,94],
        [50,142,74],[143,142,97],[284,142,98],[407,142,57],
        [17,182,111],[155,182,73],[250,182,68],[382,182,83],
        [16,222,448]],
      hooks: [[381,62],[234,102],[101,102],[377,142],[196,182],[313,142]],
      wicks: [[345,142],[63,102],[156,222]]
    },
    {
      name: '月蚀', home: 47, speed: 8.0, seal: [338,222], wind: 34.0,
      rows: [[15,62,115],[247,62,91],[391,62,73],
        [97,106,105],[278,96,90],[398,96,65],
        [27,149,57],[147,148,76],[296,139,77],[407,151,57],
        [64,188,82],[229,179,79],[338,190,126],
        [16,222,448]],
      hooks: [[95,62],[285,96],[459,96],[164,148],[263,179],[365,139]],
      wicks: [[199,148],[429,96],[308,222]]
    }
  ];

  function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerpf(a, b, t) { return a + (b - a) * t; }
  function moveToward(from, to, delta) {
    if (Math.abs(to - from) <= delta) return to;
    return from + Math.sign(to - from) * delta;
  }

  function Dive(index) {
    this.level = 0;
    this.slabs = [];
    this.hooks = [];
    this.wicks = [];
    this.spent = [];
    this.found = [];
    this.home = { x: 0, y: 62 };
    this.pos = { x: 0, y: 0 };
    this.velocity = { x: 0, y: 0 };
    this.facing = 1;
    this.grounded = true;
    this.grace = 0;
    this.buffered = 0;
    this.skip_y = -100;
    this.state = 'play';
    this.water = 245;
    this.clock = 0;
    this.elapsed = 0;
    this.loot = 0;
    this.target = -1;
    this.source = { x: 0, y: 0 };
    this.flight = 0;
    this.shade = { x: 240, y: 220 };
    this.sleeping = 0;
    this.invuln = 0;
    this.seal = { x: 0, y: 0 };
    this.seal_used = false;
    this.frost = 0;
    this.wind = 0;
    this.wind_speed = 0;
    this.note = '';
    this.note_time = 0;
    this.effects = [];
    this._init(index || 0);
  }

  Dive.ROOMS = ROOMS;
  Dive.WIND_PHASE = WIND_PHASE;

  Dive.prototype._init = function (index) {
    this.level = index;
    var data = ROOMS[index];
    for (var i = 0; i < data.rows.length; i++) {
      var r = data.rows[i];
      this.slabs.push({ x: r[0], y: r[1], w: r[2], h: 9 });
    }
    for (var h = 0; h < data.hooks.length; h++) {
      this.hooks.push({ x: data.hooks[h][0], y: data.hooks[h][1] });
      this.spent.push(false);
    }
    for (var w = 0; w < data.wicks.length; w++) {
      this.wicks.push({ x: data.wicks[w][0], y: data.wicks[w][1] });
      this.found.push(false);
    }
    if (data.seal) { this.seal = { x: data.seal[0], y: data.seal[1] }; }
    this.wind_speed = data.wind || 0;
    this.wind = this.wind_speed;
    this.home = { x: data.home, y: 62 };
    this.facing = this.home.x < 200 ? 1 : -1;
    this.pos = { x: this.home.x + 30 * this.facing, y: 62 };
    this.shade = { x: 240, y: 220 };
  };

  Dive.prototype.hasSeal = function () {
    return this.seal.x !== 0 || this.seal.y !== 0;
  };

  function fposmod(x, y) {
    var r = x % y;
    return r < 0 ? r + y : r;
  }

  Dive.prototype.hint = function (line, duration) {
    this.note = line;
    this.note_time = duration === undefined ? 1.6 : duration;
  };

  Dive.prototype.near_wick = function () {
    for (var i = 0; i < this.wicks.length; i++) {
      if (this.found[i]) continue;
      var w = this.wicks[i];
      var dx = this.pos.x - w.x, dy = this.pos.y - w.y;
      if (dx * dx + dy * dy <= 400 && this.water > w.y - 10) return i;
    }
    return -1;
  };

  Dive.prototype.at_home = function () {
    var dx = this.pos.x - this.home.x, dy = this.pos.y - this.home.y;
    return dx * dx + dy * dy < 576;
  };

  Dive.prototype.use = function () {
    if (this.state !== 'play' || this.target >= 0) return;
    if (this.at_home() && this.loot > 0) {
      this.state = 'safe';
      this.effects.push('home');
      return;
    }
    var i = this.near_wick();
    if (i < 0) {
      this.hint(this.loot === 0 ? '靠近金色灯芯按 E 取走' : '回到井口按 E，或继续找灯芯');
      return;
    }
    if (this.loot === 0) {
      this.shade = { x: this.pos.x < 240 ? 430 : 50, y: 194 };
      this.sleeping = 1.8;
    }
    this.found[i] = true;
    this.loot += 1;
    this.effects.push('wick');
    this.hint(['', '水醒了！带回井口，或再拿一枚', '潮水加快了，借灯能撞散水鬼', '三芯齐了，快回井口！'][this.loot], 2.2);
  };

  Dive.prototype.can_hook = function (i) {
    if (i < 0 || i >= this.hooks.length || this.spent[i] || this.hooks[i].y - 10 >= this.water) return false;
    var dx = this.pos.x - this.hooks[i].x, dy = this.pos.y - this.hooks[i].y;
    var d = Math.sqrt(dx * dx + dy * dy);
    return d >= 17.0 && d <= REACH;
  };

  Dive.prototype.aim = function (direction) {
    var pick = -1, best = -Infinity;
    var zero = direction.x === 0 && direction.y === 0;
    for (var i = 0; i < this.hooks.length; i++) {
      if (!this.can_hook(i)) continue;
      var diffx = this.hooks[i].x - this.pos.x, diffy = this.hooks[i].y - this.pos.y;
      var score;
      if (zero) {
        var goal = this.loot > 0 ? this.home : this.wicks[0];
        var gx = goal.x - this.hooks[i].x, gy = goal.y - this.hooks[i].y;
        score = -Math.sqrt(gx * gx + gy * gy);
      } else {
        var dl = Math.sqrt(diffx * diffx + diffy * diffy) || 1;
        var il = Math.hypot(direction.x, direction.y) || 1;
        score = ((diffx * direction.x + diffy * direction.y) / (dl * il)) * 120.0 - dl * 0.25;
      }
      if (score > best) { best = score; pick = i; }
    }
    return pick;
  };

  Dive.prototype.hook = function (i) {
    if (this.state !== 'play' || this.target !== -1) return;
    if (!this.can_hook(i)) { this.hint('向亮着的青灯靠近一点', 0.9); return; }
    this.target = i;
    this.source = { x: this.pos.x, y: this.pos.y };
    this.flight = 0;
    this.spent[i] = true;
    this.velocity.x = 0; this.velocity.y = 0;
    this.facing = this.hooks[i].x > this.pos.x ? 1 : -1;
    this.grounded = false;
    this.grace = 0;
    this.buffered = 0;
    this.skip_y = -100;
    this.effects.push('fly');
  };

  Dive.prototype.drop = function () {
    if (this.grounded && this.target < 0 && this.pos.y < 220 && this.state === 'play') {
      this.skip_y = this.pos.y;
      this.grounded = false;
      this.grace = 0;
      this.buffered = 0;
      this.velocity.y = 85;
    }
  };

  Dive.prototype.walk = function (dt, axis, held) {
    if (axis !== 0) this.facing = axis > 0 ? 1 : -1;
    this.velocity.x = moveToward(this.velocity.x, axis * 145.0, (this.grounded ? 1580.0 : 1040.0) * dt);
    this.grace = this.grounded ? 0.095 : Math.max(0, this.grace - dt);
    if (this.buffered > 0 && this.grace > 0) {
      this.velocity.y = -JUMP;
      this.buffered = 0;
      this.grace = 0;
      this.grounded = false;
      this.effects.push('jump');
    }
    this.buffered = Math.max(0, this.buffered - dt);
    if (!held && this.velocity.y < -150) this.velocity.y = -150;
    this.velocity.y = Math.min(365, this.velocity.y + GRAVITY * dt);
    var drift = this.grounded ? 0.0 : this.wind;
    this.pos.x = clampf(this.pos.x + (this.velocity.x + drift) * dt, 19, 461);
    var before = this.pos.y;
    this.pos.y += this.velocity.y * dt;
    if (this.pos.y < 41) {
      this.pos.y = 41;
      this.velocity.y = Math.max(this.velocity.y, 0);
    }
    this.grounded = false;
    if (this.velocity.y >= 0) {
      for (var i = 0; i < this.slabs.length; i++) {
        var slab = this.slabs[i];
        var y = slab.y;
        if (y === this.skip_y || before > y + 0.01 || this.pos.y < y) continue;
        if (this.pos.x >= slab.x - 4 && this.pos.x <= slab.x + slab.w + 4) {
          this.pos.y = y;
          this.velocity.y = 0;
          this.grounded = true;
          break;
        }
      }
    }
    if (this.pos.y > this.skip_y + 2) this.skip_y = -100;
  };

  Dive.prototype.tick = function (dt, axis, held) {
    if (this.state !== 'play') return;
    this.clock += dt;
    this.wind = fposmod(this.clock, WIND_PHASE * 2.0) < WIND_PHASE ? this.wind_speed : -this.wind_speed;
    this.note_time = Math.max(0, this.note_time - dt);
    var rushing = this.target >= 0;
    if (rushing) {
      this.flight = Math.min(1, this.flight + dt / 0.21);
      var k = 1 - Math.pow(1 - this.flight, 2);
      var hk = this.hooks[this.target];
      this.pos.x = lerpf(this.source.x, hk.x, k);
      this.pos.y = lerpf(this.source.y, hk.y, k) - 12 * Math.sin(Math.PI * this.flight);
      this.pos.y = Math.max(41, this.pos.y);
      if (this.flight >= 1) {
        this.pos.x = hk.x;
        this.pos.y = hk.y;
        this.target = -1;
        this.grounded = true;
        this.invuln = 0.22;
        this.effects.push('land');
      }
    } else {
      this.walk(dt, axis, held);
    }
    if (this.loot === 0) return;
    this.elapsed += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    if (!this.seal_used && this.hasSeal() && this.water > this.seal.y - 10.0) {
      var sdx = this.pos.x - this.seal.x, sdy = this.pos.y - this.seal.y;
      if (sdx * sdx + sdy * sdy <= SEAL_RADIUS * SEAL_RADIUS) {
        this.seal_used = true;
        this.frost = FREEZE_DURATION;
        this.effects.push('freeze');
        this.hint('冰印冻结了潮水和水鬼', 2.0);
        return;
      }
    }
    var hazard_time = dt;
    if (this.frost > 0) {
      hazard_time -= Math.min(this.frost, dt);
      this.frost = Math.max(0, this.frost - dt);
    }
    if (hazard_time > 0) this._advance_hazards(hazard_time, rushing);
    if (this.water <= this.pos.y - 10.0) {
      this.state = 'lost';
      this.effects.push('lost');
    }
  };

  Dive.prototype._advance_hazards = function (dt, rushing) {
    this.water -= dt * (ROOMS[this.level].speed + 3.6 * (this.loot - 1));
    this.sleeping = Math.max(0, this.sleeping - dt);
    if (this.sleeping <= 0) {
      var cx = this.pos.x, cy = this.pos.y - 10;
      var spd = dt * (34 + 6 * this.level + 8 * this.loot);
      var dx = cx - this.shade.x, dy = cy - this.shade.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= spd) { this.shade.x = cx; this.shade.y = cy; }
      else if (dist > 0) { this.shade.x += dx / dist * spd; this.shade.y += dy / dist * spd; }
      dx = this.shade.x - cx; dy = this.shade.y - cy;
      dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < (rushing ? 26 : 13)) {
        if (rushing || this.invuln > 0) {
          this.effects.push('break');
          this.sleeping = 3.5;
          this.hint('撞散水鬼了', 0.9);
        } else {
          this.water -= 23;
          this.sleeping = 2.0;
          this.effects.push('hit');
          this.hint('水鬼追上来了，水位猛涨！');
        }
        this.shade = { x: this.pos.x < 240 ? 451 : 29, y: clampf(this.water - 14, 60, 215) };
      }
    }
  };

  global.Dive = Dive;
})(typeof window !== 'undefined' ? window : globalThis);
