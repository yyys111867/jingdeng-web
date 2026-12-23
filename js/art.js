/* 像素井壁 / 平台 / 水面绘制（由 well_art.gd 移植到 Canvas 2D，480×270 逻辑分辨率） */
(function (global) {
  'use strict';

  var W = 480, H = 270;
  var WIND_PHASE = global.Dive ? global.Dive.WIND_PHASE : 2.6;

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function hex(n) {
    return '#' + ('000000' + (n & 0xffffff).toString(16)).slice(-6);
  }
  function rgbaN(n, a) {
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rgbaF(r, g, b, a) {
    return 'rgba(' + Math.round(r * 255) + ',' + Math.round(g * 255) + ',' + Math.round(b * 255) + ',' + a + ')';
  }
  function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fposmod(x, y) { var r = x % y; return r < 0 ? r + y : r; }

  /* 确定性随机（mulberry32），每个关卡固定种子，保证同一关每次进入画面一致 */
  function Rng(seed) { this.s = seed >>> 0; }
  Rng.prototype.randf = function () {
    var t = this.s += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Rng.prototype.range = function (a, b) { return a + Math.floor(this.randf() * (b - a + 1)); };

  var rng = new Rng(1);
  var g = null; // 当前绘制目标 ctx
  var curLevel = -1;
  var curKey = '';

  function box(x, y, w, h, rgb) {
    var left = Math.max(x, 0), top = Math.max(y, 0);
    var right = Math.min(x + w, W), bottom = Math.min(y + h, H);
    if (right > left && bottom > top) {
      g.fillStyle = typeof rgb === 'number' ? hex(rgb) : rgb;
      g.fillRect(left, top, right - left, bottom - top);
    }
  }

  function moss(x, y, w) {
    for (var i = 0; i < w; i++) {
      var depth = rng.range(1, 4);
      box(x + i, y, 1, depth, 0x234043);
      box(x + i, y - (i % 3), 1, 2, 0x41605a);
      if (i % 6 === 1) box(x + i, y - 2, 2, 1, 0x67836b);
    }
  }

  function vine(x, y, length) {
    var side = 1;
    for (var i = 0; i < length; i++) {
      if (i % 7 === 0) x += rng.range(-1, 1);
      box(x, y + i, 1, 1, 0x274344);
      if (i % 5 === 1) {
        box(x + Math.min(0, 3 * side), y + i, 4, 1, 0x31534e);
        box(x + side * 2, y + i + 1, 2, 2, 0x24443f);
        box(x + side * 2, y + i, 1, 1, 0x507066);
        side = -side;
      }
    }
  }

  function windowDraw(x, y, lit) {
    box(x - 3, y + 3, 24, 21, 0x101e2b);
    box(x - 2, y, 22, 21, 0x1c303c);
    box(x, y - 2, 18, 2, 0x243b47);
    box(x, y, 18, 20, 0x08151f);
    box(x + 1, y + 2, 16, 16, 0x142934);
    for (var row = 0; row < 2; row++) {
      for (var col = 0; col < 3; col++) {
        var px = x + 2 + col * 5;
        var py = y + 3 + row * 8;
        box(px, py, 4, 7, lit ? 0x315261 : 0x0b1a25);
        if (lit) {
          box(px, py + 3, 4, 4, row === 0 ? 0x456874 : 0x385964);
          box(px, py, 1, 7, 0x254755);
        }
      }
    }
    box(x - 4, y + 20, 26, 4, 0x0b1921);
    box(x - 4, y + 20, 25, 1, 0x345160);
    box(x - 1, y + 21, 19, 1, 0x1c3542);
  }

  function eave(x, y, side, width) {
    var offs = [12, 45];
    for (var oi = 0; oi < offs.length; oi++) {
      var post = x + side * offs[oi];
      box(post - 4, y + 2, 9, 62, 0x0b1822);
      box(post - 2, y + 7, 5, 52, 0x232931);
      box(post + 1, y + 9, 1, 40, 0x363439);
      for (var j = 0; j < 12; j++) box(post + j * side, y + 20 - j, 3, 4, 0x16232c);
      box(post - 7, y + 8, 15, 4, 0x303139);
      box(post - 5, y + 13, 11, 2, 0x3d393b);
    }
    var left = side > 0 ? x : x - width;
    box(left, y + 1, width, 8, 0x08151f);
    box(left, y + 5, width, 2, 0x293039);
    for (var n = 0; n < width; n++) {
      var px = x + side * n;
      var lift = Math.max(0, n - width + 17);
      var py = y - 5 + (n >> 3) - ((lift * lift) >> 5);
      box(px, py - 4, 1, 9, 0x0b1925);
      box(px, py - 4, 1, 5, n % 6 < 4 ? 0x233b49 : 0x162c39);
      box(px, py - 4, 1, 1, 0x39515e);
      box(px, py + 2, 1, 1, 0x2e4652);
      if (n % 6 === 2) box(px, py + 3, 1, 1, 0x43606a);
    }
    vine(x + side * (width - 13), y + 5, 24);
    vine(x + side * (width - 20), y + 6, 13);
  }

  function masonry(side) {
    for (var row = 0; row < 19; row++) {
      var py = row * 15 - 4;
      var width = rng.range(10, 16);
      var px = side > 0 ? 0 : W - width;
      box(px, py, width, 15, 0x060f19);
      box(px, py + 1, width, 12, 0x162736);
      box(px, py + 1, width, 1, 0x314858);
      var edge = side > 0 ? width - 1 : px;
      box(edge, py + 2, 1, 9, 0x2a414c);
      box(edge - side * 3, py + 4, 2, 7, 0x1d303f);
      if (row % 4 === 1) {
        moss(px, py, width);
        vine(edge, py, rng.range(21, 41));
      }
    }
  }

  function slabDraw(slab) {
    var x = Math.round(slab.x), y = Math.round(slab.y);
    var w = Math.round(slab.w), h = Math.round(slab.h || 9);
    box(x + 2, y + 3, w - 4, h + 2, 0x09151e);
    box(x, y, w, h, 0x0a1820);
    box(x + 1, y + h - 3, w - 2, 2, 0x372f2b);
    var start = 0;
    while (start < w) {
      var size = Math.min(w - start, rng.range(13, 23));
      if (w - start - size < 7) size = w - start;
      var px = x + start;
      var stone = rng.randf() < 0.5 ? 0x3b505c : 0x364753;
      box(px, y, size - 1, h - 3, stone);
      box(px, y + 1, size - 1, 2, 0x566b71);
      box(px, y, size - 1, 1, 0x91a89d);
      box(px + 2, y, size >> 2, 1, 0xb3c2a7);
      box(px + size - 3, y + 3, 2, h - 6, 0x283946);
      box(px + 1, y + h - 4, size - 4, 1, 0x1d2f3c);
      box(px + 3, y + 4, 3, 1, 0x526368);
      if (size > 11 && rng.randf() < 0.46) moss(px + 3, y + 1, rng.range(3, 7));
      start += size;
    }
    if (w >= 32) {
      var px2 = [x + 5, x + w - 11];
      for (var pi = 0; pi < 2; pi++) {
        var bx = px2[pi];
        box(bx, y + h - 3, 6, 5, 0x192127);
        box(bx + 1, y + h - 3, 4, 3, 0x544337);
        box(bx + 2, y + h - 2, 2, 1, 0x806951);
      }
      if (rng.randf() < 0.55) vine(x + w - 6, y + h + 1, rng.range(7, 17));
    }
  }

  function bridge() {
    for (var x = 82; x < 400; x++) {
      var u = (x - 82) / 318.0;
      var height = Math.round(Math.sin(Math.PI * u) * 49);
      var ys = [65, 89];
      for (var k = 0; k < 2; k++) box(x, ys[k] + height, 1, 2, 0x443c40);
      if (x % 12 === 0) {
        box(x, 65 + height, 2, 25, 0x443c40);
        box(x, 90 + height, 10, 4, 0x393038);
      }
    }
    var xs = [78, 396];
    for (var j = 0; j < 2; j++) {
      var bx = xs[j];
      box(bx, 38, 8, 91, 0x27313d);
      box(bx + 2, 39, 2, 88, 0x4b4341);
      box(bx - 2, 57, 12, 4, 0x68503a);
    }
  }

  function bronzeBell() {
    var xs = [219, 255];
    for (var xi = 0; xi < 2; xi++) {
      var x = xs[xi];
      for (var y = 22; y < 87; y += 6) {
        box(x, y, 4, 5, 0x443742);
        box(x + 1, y + 1, 2, 3, 0x181d2d);
        box(x + 2, y + 4, 1, 3, 0x5a4850);
      }
    }
    for (var yy = 0; yy < 55; yy++) {
      var half = 24 + Math.round(Math.pow(yy / 54, 3) * 8);
      if (yy < 10) half -= 10 - yy;
      box(239 - half, 85 + yy, 2 * half, 1, 0x433442);
      box(240 - half, 85 + yy, 6, 1, 0x5a4545);
      box(233 + half, 85 + yy, 6, 1, 0x2c2637);
      if ([7, 11, 38, 41, 49, 53].indexOf(yy) >= 0) box(238 - half, 85 + yy, 2 * half + 2, 2, 0x6a5248);
    }
    for (var y2 = -9; y2 < 10; y2++) {
      var half2 = 9 - Math.abs(y2);
      box(239 - half2, 110 + y2, 2 * half2 + 1, 1, 0x705144);
      box(239 - half2, 110 + y2, half2, 1, 0x433442);
    }
    box(235, 140, 8, 8, 0x6a5248);
    box(238, 148, 2, 26, 0x6b3540);
    box(236, 174, 6, 14, 0x743443);
  }

  function disk(cx, cy, radius, ink) {
    for (var dy = -radius; dy <= radius; dy++) {
      var span = Math.floor(Math.sqrt(radius * radius - dy * dy));
      box(cx - span, cy + dy, 2 * span + 1, 1, ink);
    }
  }

  function crystal(x, base, length, width, lean) {
    for (var i = 0; i < length; i++) {
      var u = i / length;
      var tip = clampf((u - 0.68) / 0.32, 0, 1);
      var cx = x + Math.round(lean * u);
      var half = Math.max(1, Math.round(width * (1 - tip)));
      var cut = Math.round(half * (0.65 - u * 0.3));
      var y = base - i;
      box(cx - half, y, 2 * half, 1, 0x1a385b);
      box(cx - half, y, cut + half, 1, i % 25 < 20 ? 0x265478 : 0x295b7c);
      box(cx - half, y, 1, 1, 0x497d9a);
      box(cx + cut, y, 1, 1, 0x3a85aa);
      if (u >= 0.68) {
        box(cx - half, y, half, 1, 0x4186a5);
        box(cx - half, y, 1, 1, 0x82c4d4);
      }
      if ((u > 0.28 && u < 0.49) || (u > 0.56 && u < 0.67)) box(cx - half + 3, y, 1, 1, 0x42769a);
    }
  }

  function frost() {
    for (var i = 0; i < 6; i++) disk(247, 153, 107 - 14 * i, 0x102337 + 0x010307 * i);
    for (var x = 22; x < 462; x += 7) {
      var ridge = Math.round(12.0 + 18.0 * Math.sin(x * 0.04) + 7.0 * Math.cos(x * 0.07));
      box(x, 194 + ridge, 7, 74, 0x0b1d2e);
      if (x % 3 === 0) crystal(x, 220, rng.range(15, 48), 6, rng.range(-9, 9));
    }
    crystal(221, 210, 96, 14, -42);
    crystal(264, 201, 110, 17, 33);
    crystal(234, 202, 143, 22, 10);
    crystal(257, 215, 79, 14, -4);
    crystal(218, 218, 59, 12, -24);
    crystal(286, 221, 67, 10, 29);
    for (var x2 = 16; x2 < 467; x2 += 9) {
      var length = rng.range(7, 39);
      if (x2 < 90 || x2 > 380) length += rng.range(4, 22);
      for (var j = 0; j < length; j++) {
        var width = Math.max(1, Math.round(7.0 * (1.0 - j / length)));
        box(x2 - width, 25 + j, width * 2, 1, 0x1f415c);
        box(x2 - width, 25 + j, width, 1, 0x2d5a74);
        box(x2 - width, 25 + j, 1, 1, 0x5489a4);
      }
      box(x2 - 1, 25 + length, 1, 2, 0x6cacc4);
    }
  }

  function windGate() {
    disk(240, 128, 103, 0x0a1c25);
    disk(240, 128, 100, 0x38505a);
    disk(240, 128, 98, 0x20343e);
    disk(240, 128, 94, 0x0b1d27);
    for (var x = 149; x < 332; x++) {
      var dx = x - 240;
      var span = Math.floor(Math.sqrt(91 * 91 - dx * dx));
      var mountain = 127 + Math.round(19.0 * Math.sin(x * 0.068) + 11.0 * Math.cos(x * 0.13));
      var near = 163 + Math.round(20.0 * Math.cos(x * 0.054) + 8.0 * Math.sin(x * 0.18));
      var top = 128 - span;
      var bottom = 128 + span;
      box(x, top, 1, bottom - top, 0x213d4b);
      for (var band = 0; band < 7; band++) {
        var y = Math.max(top, 51 + 10 * band);
        box(x, y, 1, bottom - y, 0x24424e + 0x030402 * band);
      }
      box(x, Math.max(top, mountain), 1, bottom - Math.max(top, mountain), 0x244451);
      box(x, Math.max(top, near), 1, bottom - Math.max(top, near), 0x172f3c);
    }
    var pillars = [72, 408];
    for (var pi = 0; pi < 2; pi++) {
      var px = pillars[pi];
      box(px - 3, 42, 7, 70, 0x242c34);
      box(px - 1, 42, 2, 70, 0x54483d);
      box(px - 5, 44, 11, 3, 0x856747);
      box(px - 4, 50, 9, 3, 0x66533f);
    }
    for (var x2 = 72; x2 < 409; x2++) {
      var drop = Math.round(31.0 * Math.sin((x2 - 72) * Math.PI / 336.0));
      box(x2, 49 + drop, 1, 1, 0x705e4a);
    }
  }

  function pagoda(x, base, floors) {
    box(x - 9, base - floors * 14, 19, floors * 14, 0x160f20);
    for (var i = 0; i < floors; i++) {
      var y = base - 9 - i * 14;
      var half = 23 - 2 * i;
      for (var j = -half; j <= half; j++) {
        var u = Math.abs(j) / half;
        var lift = Math.round(7.0 * Math.pow(1.0 - u, 2.0) + 3.0 * Math.pow(u, 7.0));
        box(x + j, y - lift, 1, lift + 2, 0x170f1c);
        box(x + j, y - lift, 1, 1, 0x5f3041);
      }
      for (var k = -6; k <= 6; k += 4) box(x + k, y + 3, 2, 3, 0x6a3435);
    }
    box(x, base - floors * 14 - 19, 1, 19, 0x160f20);
    box(x - 1, base - floors * 14 - 13, 3, 6, 0x160f20);
  }

  function eclipse() {
    for (var i = 0; i < 9; i++) disk(236, 102, 93 - i * 6, 0x25192a + 0x060101 * i);
    disk(236, 102, 44, 0x87333d);
    disk(236, 102, 42, 0xbe503f);
    disk(236, 102, 40, 0xd97852);
    disk(239, 99, 39, 0x321729);
    disk(240, 98, 37, 0x1c1123);
    for (var j = 0; j < 14; j++) {
      var x = rng.range(145, 295);
      var y = rng.range(115, 162);
      box(x, y, rng.range(18, 66), 1 + j % 2, 0x532333);
    }
    for (var x2 = 16; x2 < 466; x2 += 4) {
      var ridge = 192 + Math.round(8.0 * Math.cos(x2 * 0.09) - 19.0 * Math.cos(x2 * 0.038));
      box(x2, ridge, 4, 80, 0x170f20);
    }
    pagoda(304, 183, 5);
    pagoda(162, 184, 3);
    var sides = [-1, 1];
    for (var si = 0; si < 2; si++) {
      var side = sides[si];
      for (var k = 0; k < 115; k++) {
        var bx = 240 + side * (230 - k);
        var by = 86 - (k >> 2) + Math.round(6.0 * Math.sin(0.07 * k)) + side * 8;
        box(bx, by, 2, 2 + ((115 - k) >> 4), 0x150f1d);
        if (k % 11 === 4) {
          for (var m = 0; m < 12; m++) box(bx - side * m, by - m, 2, 2, 0x1a1020);
          for (var n = 0; n < 15; n++) {
            var lx = bx + rng.range(-16, 10);
            var ly = by + rng.range(-19, -5);
            box(lx, ly, 3 + n % 5, 2 + n % 3, 0x592035 + 0x100505 * (n % 3));
          }
        }
      }
    }
  }

  function moonlight(ctx) {
    var img = ctx.getImageData(0, 0, W, H);
    var d = img.data;
    var mr = 0x66, mg = 0x95, mb = 0xa4;
    for (var y = 0; y < 206; y++) {
      var fade = Math.pow(1.0 - y / 206.0, 1.7);
      var edge = 18 + (y >> 1);
      for (var x = edge; x < edge + 131; x++) {
        var dx = x - edge;
        var intensity = 0.08;
        if (dx < 26 || (dx >= 41 && dx < 98)) intensity = 0.27;
        else if (dx > 103 && dx < 112) intensity = 0.20;
        var k = intensity * fade;
        var o = (y * W + x) * 4;
        d[o] = d[o] + (mr - d[o]) * k;
        d[o + 1] = d[o + 1] + (mg - d[o + 1]) * k;
        d[o + 2] = d[o + 2] + (mb - d[o + 2]) * k;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /* 按通道乘法给整张画布染色（模拟 Godot modulate） */
  function tinted(src, tr, tg, tb) {
    var c = makeCanvas(W, H);
    var cx = c.getContext('2d');
    cx.drawImage(src, 0, 0);
    if (Math.abs(tr - 1) < 1e-3 && Math.abs(tg - 1) < 1e-3 && Math.abs(tb - 1) < 1e-3) return c;
    var img = cx.getImageData(0, 0, W, H);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = Math.min(255, d[i] * tr);
      d[i + 1] = Math.min(255, d[i + 1] * tg);
      d[i + 2] = Math.min(255, d[i + 2] * tb);
    }
    cx.putImageData(img, 0, 0);
    return c;
  }

  function snapshot() {
    var c = makeCanvas(W, H);
    c.getContext('2d').drawImage(g.canvas, 0, 0);
    return c;
  }

  var state = { bg: null, fg: null, level: -1, key: '' };

  function build(slabs, level) {
    var key = level + '|' + slabs.map(function (s) { return s.x + ',' + s.y + ',' + s.w; }).join(';');
    if (state.key === key && state.bg) return;
    rng = new Rng(53571);
    var base = makeCanvas(W, H);
    g = base.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = hex(0x091620);
    g.fillRect(0, 0, W, H);

    for (var row = 0; row < 24; row++) {
      var py = row * 12 - 4;
      var px = -rng.range(1, 28);
      while (px < W) {
        var size = rng.range(19, 36);
        var shade = rng.range(0, 4);
        var brick = 0x0e1f2c + shade * 0x010101;
        if (level === 3) brick += 0x00040b;
        else if (level === 5) brick = 0x221626 + shade * 0x010101;
        box(px, py, size - 1, 11, brick);
        box(px + 1, py, size - 3, 1, brick + 0x020405);
        box(px + 1, py + 9, size - 4, 2, brick - 0x020304);
        if (shade === 1) {
          box(px + 5, py + 3, 7, 2, brick + 0x020405);
          box(px + 13, py + 6, 2, 1, brick + 0x030506);
        }
        px += size;
      }
    }

    var bgLayer = null, fgLayer = null;
    if (level < 3) {
      if (level === 1) bridge();
      else if (level === 2) bronzeBell();
      windowDraw(92, 60, true);
      windowDraw(362, 92, false);
      windowDraw(268, 156, false);
      windowDraw(54, 198, false);
      eave(0, 69, 1, 76);
      eave(479, 115, -1, 91);
      eave(0, 207, 1, 89);
      moonlight(g);
    } else {
      if (level === 3) frost();
      else if (level === 4) {
        eave(0, 100, 1, 87);
        eave(479, 100, -1, 87);
        windGate();
      } else if (level === 5) eclipse();
      bgLayer = snapshot();
      g.clearRect(0, 0, W, H);
    }

    masonry(1);
    masonry(-1);
    for (var x = 14; x < W; x += 31) {
      box(x, 18, 30, 11, 0x0b1820);
      box(x + 2, 22, 26, 5, 0x203543);
      if (level < 3) vine(x + 4, 26, rng.range(6, 29));
    }
    for (var si = 0; si < slabs.length; si++) slabDraw(slabs[si]);

    if (level < 3) {
      bgLayer = snapshot();
      fgLayer = null;
    } else {
      fgLayer = snapshot();
    }

    // 图层染色（与 well_art.gd paint_back 里的 tint 一致）
    var tr = 1, tg = 1, tb = 1;
    if (level === 1) { tr = 0.9; tg = 1.15; tb = 1.0; }
    else if (level === 2) { tr = 1.38; tg = 0.87; tb = 1.04; }
    state.bg = tinted(bgLayer, tr, tg, tb);
    if (fgLayer) {
      var fr = 1, fg2 = 1, fb = 1;
      if (level === 3) { fr = 0.84; fg2 = 1.10; fb = 1.28; }
      else if (level === 4) { fr = 1.08; fg2 = 1.06; fb = 0.94; }
      else if (level === 5) { fr = 1.25; fg2 = 0.76; fb = 0.88; }
      state.fg = tinted(fgLayer, fr, fg2, fb);
    } else {
      state.fg = null;
    }
    state.key = key;
    state.level = level;
    curLevel = level;
    g = null;
  }

  function flurries(ctx, t) {
    for (var i = 0; i < 52; i++) {
      var x = (i * 97) % 480 + Math.round(Math.sin(t * 0.9 + i) * 7.0);
      var y = 24 + Math.floor(fposmod(i * 47.0 + t * (6.0 + i % 7), 224.0));
      var alpha = 0.30 + 0.15 * Math.sin(t * 1.7 + i);
      ctx.fillStyle = rgbaF(0.65, 0.88, 1.0, alpha);
      ctx.fillRect(x, y, 1 + i % 2, 1);
    }
    var tips = [[244, 60], [297, 92], [179, 115], [253, 137]];
    for (var j = 0; j < tips.length; j++) {
      var p = tips[j];
      var sparkle = Math.pow(Math.max(0.0, Math.sin(t * 2.7 + p[0])), 10.0);
      ctx.fillStyle = rgbaF(0.68, 0.94, 1.0, sparkle * 0.82);
      ctx.fillRect(p[0] - 2, p[1], 5, 1);
      ctx.fillRect(p[0], p[1] - 3, 1, 7);
    }
  }

  function windFx(ctx, t) {
    var gust = t * Math.PI / WIND_PHASE;
    for (var i = 0; i < 9; i++) {
      var x = 163 + Math.floor(fposmod(i * 39.0 - 10.0 * Math.cos(gust), 127.0));
      var y = 90 + (i * 23) % 49;
      var alpha = 0.22 * clampf(Math.min(x - 163, 290 - x) / 19.0, 0.0, 1.0);
      ctx.fillStyle = rgbaF(0.64, 0.79, 0.79, alpha);
      ctx.fillRect(x, y, 31, 2);
      ctx.fillRect(x + 7, y - 2, 16, 2);
      ctx.fillRect(x + 14, y - 4, 7, 2);
      ctx.fillRect(x + 18, y + 3, 21, 1);
    }
    var dyes = [0x824d43, 0x506783, 0x937348, 0x39716b, 0x857d6c];
    for (var k = 0; k < 17; k++) {
      var fx = 80 + 20 * k;
      var fy = 50 + Math.round(31.0 * Math.sin((fx - 72) * Math.PI / 336.0));
      var c = dyes[k % dyes.length];
      var r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255;
      var dark = rgbaN(c, 1).replace('rgba(' + r + ',' + gg + ',' + b + ',1)', '');
      dark = 'rgb(' + Math.round(r * 0.78) + ',' + Math.round(gg * 0.78) + ',' + Math.round(b * 0.78) + ')';
      var light = 'rgb(' + Math.round(r + (255 - r) * 0.18) + ',' + Math.round(gg + (255 - gg) * 0.18) + ',' + Math.round(b + (255 - b) * 0.18) + ')';
      for (var j = 0; j < 5; j++) {
        var wave = Math.round(j * (1.1 * Math.sin(gust) + 0.38 * Math.sin(t * 3.2 + fx * 0.048 - j * 0.7)));
        var width = 10 - j;
        ctx.fillStyle = rgbaN(c, 1);
        ctx.fillRect(fx + wave, fy + j * 3, width, 3);
        ctx.fillStyle = dark;
        ctx.fillRect(fx + wave + width - 2, fy + j * 3, 2, 3);
        if (j === 1 || j === 3) {
          ctx.fillStyle = light;
          ctx.fillRect(fx + wave + 1, fy + j * 3, width - 3, 1);
        }
      }
    }
  }

  function fallingLeaves(ctx, t, danger) {
    var drift = -19.0 * Math.cos(t * Math.PI / WIND_PHASE);
    for (var i = 0; i < 21; i++) {
      var phase = t * 1.9 + i * 2.7;
      var x = Math.floor(fposmod(i * 121.0 + drift + Math.sin(phase) * 5.0, 480.0));
      var y = 27 + Math.floor(fposmod(i * 37.0 + t * (7.0 + i % 5), 215.0));
      var tilt = Math.round(Math.sin(phase));
      ctx.fillStyle = rgbaF(0.70, 0.22, 0.18, 0.42 + 0.17 * Math.sin(phase) + 0.1 * danger);
      ctx.fillRect(x, y, 3, 1);
      ctx.fillRect(x + 1 + tilt, y - 1, 1, 3);
      ctx.fillRect(x + 2 + tilt, y + 1, 1, 1);
    }
  }

  function paintBack(ctx, slabs, t, danger, level) {
    build(slabs, level);
    ctx.drawImage(state.bg, 0, 0);
    if (state.fg) {
      if (level === 3) flurries(ctx, t);
      else if (level === 4) windFx(ctx, t);
      else if (level === 5) fallingLeaves(ctx, t, danger);
      ctx.drawImage(state.fg, 0, 0);
      return;
    }
    for (var i = 0; i < 26; i++) {
      var x = 21 + (i * 79) % 433 + Math.round(Math.sin(t * 0.6 + i) * 3.0);
      var y = 28 + Math.floor(fposmod(i * 31.0 - t * (1.8 + (i % 3)), 215.0));
      var alpha = 0.18 + 0.12 * Math.sin(t * 1.4 + i);
      ctx.fillStyle = rgbaF(0.62, 0.82, 0.84, alpha);
      ctx.fillRect(x, y, 1, 1);
    }
    for (var j = 0; j < 5; j++) {
      var phase = fposmod(t * (0.33 + 0.016 * j) + j * 0.57, 1.0);
      var rx = 26 + (j * 157) % 427;
      var ry = 29 + Math.floor(260.0 * phase * phase);
      ctx.fillStyle = rgbaF(0.38, 0.65, 0.72, 0.32 + 0.12 * danger);
      ctx.fillRect(rx, ry, 1, 3);
      ctx.fillStyle = rgbaF(0.65, 0.8, 0.81, 0.6);
      ctx.fillRect(rx, ry + 3, 1, 1);
    }
  }

  function paintWater(ctx, surface, t, level) {
    if (surface >= 272.0) return;
    var top = Math.max(-3, Math.round(surface));
    var water = rgbaF(0.025, 0.16, 0.21, 0.76);
    var edge = hex(0x194554);
    var crest = hex(0x59949b);
    var glint = hex(0x93c6bb);
    var glintCol = [0x93, 0xc6, 0xbb];
    if (level === 3) {
      water = rgbaF(0.04, 0.17, 0.32, 0.76);
      edge = hex(0x275573); crest = hex(0x629ab5); glint = hex(0xb5e5ed);
      glintCol = [0xb5, 0xe5, 0xed];
    } else if (level === 4) {
      edge = hex(0x255257);
      glint = hex(0xa3c4b6);
      glintCol = [0xa3, 0xc4, 0xb6];
    } else if (level === 5) {
      water = rgbaF(0.14, 0.05, 0.14, 0.76);
      edge = hex(0x472338); crest = hex(0x97505c); glint = hex(0xce7a6a);
      glintCol = [0xce, 0x7a, 0x6a];
    }
    ctx.fillStyle = water;
    ctx.fillRect(0, top + 2, 480, 272 - top);
    for (var x = 0; x < 480; x += 4) {
      var y = top + Math.round(Math.sin(t * 2.3 + x * 0.08) + 0.65 * Math.sin(x * 0.19 - t * 1.6));
      ctx.fillStyle = edge;
      ctx.fillRect(x, y, 4, 4);
      ctx.fillStyle = crest;
      ctx.fillRect(x, y, 4, 1);
      if (Math.sin(x * 0.16 + t * 2.0) > 0.68) {
        ctx.fillStyle = glint;
        ctx.fillRect(x, y, 4, 1);
      }
    }
    for (var i = 0; i < 46; i++) {
      var depth = 4 + (i * 13) % 61;
      var rx = (i * 79 + Math.round(7.0 * Math.sin(t * 1.5 + i))) % 480;
      var alpha = 0.30 * (1.0 - depth / 70.0);
      ctx.fillStyle = level >= 3
        ? 'rgba(' + glintCol[0] + ',' + glintCol[1] + ',' + glintCol[2] + ',' + alpha + ')'
        : rgbaF(0.4, 0.75, 0.77, alpha);
      ctx.fillRect(rx, top + depth, 3 + i % 9, 1);
    }
  }

  global.WellArt = { paintBack: paintBack, paintWater: paintWater };
})(window);
