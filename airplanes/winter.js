/* The Airplanes page in winter: snow falls behind the page, settles on its boxes and buttons, and falls off what is clicked,
   and now and then Santa flies by far behind it, with three of the game's planes.
   It dresses itself from 1 December to 6 January, both days whole, by the visitor's own calendar: the game's own dates.
   Outside them, or if anything here fails, the page is as it is without this file. It loads one picture from beside
   it, stores nothing and sends nothing, nothing it draws can be clicked, and it never holds a click up.
   Its numbers are the game's: the flakes' three layers, the snow's shape and colours, 18 seconds to build up again. */
(function () {
  'use strict';

  var today = new Date();
  if (!(today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6))) return;
  if (!window.requestAnimationFrame || !Element.prototype.closest || !Element.prototype.animate) return;

  var FIRST_MS = 12000;   // the snow's first settling, quick at first
  var AGAIN_MS = 18000;   // building up again after a fall
  var REST_MS = 700;      // bare after a fall, before it builds up
  var LEAST = 0.25;       // less snow than this does not fall
  var SVG = 'http://www.w3.org/2000/svg';

  // What the snow lies on. rise: its lowest and highest mound; lip: how far it hangs over the edge; ends: clear at each end;
  // pad: the clear edge inside the picture itself, a share of its height; edged: a line along the top, for snow on white.
  var KINDS = [
    { on: '.steps li, .panel', rise: [4, 10.5], lip: 6.5, shade: 4, ends: 5 },
    { on: '.phone', rise: [4, 12], lip: 8, shade: 0, ends: 5 },
    { on: '.badge.apple img', rise: [2, 6], lip: 2.5, shade: 0, ends: 4, round: 9 },
    { on: '.badge.play img', rise: [2, 6], lip: 2.5, shade: 0, ends: 4, round: 7, pad: 0.164 },
    { on: '.manual', rise: [2.5, 6.5], lip: 3, shade: 2, ends: 5 },
    { on: 'header > img', rise: [1.5, 4.5], lip: 2, shade: 1.5, ends: 2 },
    { on: '.steps img, .panel img', rise: [1.5, 4], lip: 2.8, shade: 1.5, ends: 3, edged: true }
  ];

  // The soft shadow under the snow: how far down each of its steps reaches, and how strong it is.
  var SHADES = [[1, 0.07], [0.75, 0.09], [0.5, 0.11], [0.25, 0.13]];

  var still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var lazy = window.matchMedia && matchMedia('(pointer: coarse)').matches;

  function random(seed) {
    var s = (Math.imul(seed, 2654435761) + 0x9e3779b9) >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function svg(name, attributes, parent) {
    var node = document.createElementNS(SVG, name);
    for (var key in attributes) node.setAttribute(key, attributes[key]);
    if (parent) parent.appendChild(node);
    return node;
  }

  // ---- The falling snow: one picture behind the page, as wide and tall as the window ----

  var LAYERS = [
    { fall: 18, wind: 5, size: [5, 7], alpha: [0.6, 0.9], many: 10, sway: 3, shaped: 0, seed: 29 },
    { fall: 30, wind: 9, size: [8, 12], alpha: [0.75, 1], many: 7, sway: 5, shaped: 0, seed: 41 },
    { fall: 46, wind: 14, size: [14, 22], alpha: [0.85, 1], many: 4, sway: 7, shaped: 0.7, seed: 53 }
  ];
  var sky, ink, wide = 0, high = 0, scale = 1, clock = 0;

  // A flake: a white heart in a soft blue rim, a round dot or six arms, painted once at the size it is shown.
  function flake(texels, arms) {
    var c = document.createElement('canvas');
    c.width = c.height = texels;
    var g = c.getContext('2d'), image = g.createImageData(texels, texels), d = image.data;
    for (var y = 0; y < texels; y++) {
      for (var x = 0; x < texels; x++) {
        var dx = (x + 0.5) / texels * 2 - 1, dy = (y + 0.5) / texels * 2 - 1, r = Math.sqrt(dx * dx + dy * dy);
        var heart = arms ? 1 - smooth(0.12, 0.28, r) : 1 - smooth(0.2, 0.52, r);
        var rim = arms ? 0 : 1 - smooth(0.4, 0.95, r);
        for (var arm = 0; arm < (arms ? 3 : 0); arm++) {
          var a = arm * Math.PI / 3;
          var along = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)), across = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
          var w = mix(0.15, 0.07, along);
          heart = Math.max(heart, (1 - smooth(w * 0.5, w, across)) * (1 - smooth(0.66, 0.8, along)));
          rim = Math.max(rim, (1 - smooth(w, w + 0.16, across)) * (1 - smooth(0.78, 0.97, along)));
        }
        rim *= 0.42;
        var alpha = 1 - (1 - heart) * (1 - rim), under = alpha > 0 ? rim * (1 - heart) / alpha : 1, i = (y * texels + x) * 4;
        d[i] = mix(255, 0x5a, under); d[i + 1] = mix(255, 0x86, under); d[i + 2] = mix(255, 0xbb, under); d[i + 3] = 255 * alpha;
      }
    }
    g.putImageData(image, 0, 0);
    return c;
  }

  function scatter() {
    var w = sky.clientWidth, h = sky.clientHeight;
    if (!w || !h || (w === wide && h === high)) return;
    wide = w; high = h;
    scale = Math.min(window.devicePixelRatio || 1, lazy ? 1.5 : 2);
    sky.width = Math.round(w * scale);
    sky.height = Math.round(h * scale);
    var unit = clamp(Math.min(w, h) / 760, 0.55, 1);
    LAYERS.forEach(function (layer) {
      var next = random(layer.seed), many = clamp(Math.round(layer.many / (unit * unit) * w * h / 100000), 4, 200);
      var texels = Math.ceil(layer.size[1] * unit * scale);
      layer.unit = unit;
      layer.dot = flake(texels, false);
      layer.star = layer.shaped ? flake(texels, true) : null;
      layer.flakes = [];
      for (var i = 0; i < many; i++) {
        layer.flakes.push({
          x: next() * (w + 48), y: next() * (h + 48), size: mix(layer.size[0], layer.size[1], next()) * unit,
          share: 0.78 + 0.44 * next(), phase: 6.283 * next(), period: 2.6 + 2.8 * next(),
          alpha: mix(layer.alpha[0], layer.alpha[1], next()), star: next() < layer.shaped, turn: 6.283 * next(), spin: (next() - 0.5) * 0.9
        });
      }
    });
  }

  function snowfall() {
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, sky.width, sky.height);
    if (flyers) flyBy();
    for (var l = 0; l < LAYERS.length; l++) {
      var layer = LAYERS[l], u = layer.unit;
      for (var i = 0; i < layer.flakes.length; i++) {
        var f = layer.flakes[i], s = f.size * scale;
        var x = (f.x + layer.wind * u * f.share * clock + layer.sway * u * Math.sin(f.phase + 6.283 * clock / f.period)) % (wide + 48);
        var y = (f.y + layer.fall * u * f.share * clock) % (high + 48);
        x = ((x < 0 ? x + wide + 48 : x) - 24) * scale;
        y = (y - 24) * scale;
        ink.globalAlpha = f.alpha;
        if (f.star) {
          var a = f.turn + f.spin * clock, c = Math.cos(a), n = Math.sin(a);
          ink.setTransform(c, n, -n, c, x, y);
          ink.drawImage(layer.star, -s / 2, -s / 2, s, s);
          ink.setTransform(1, 0, 0, 1, 0, 0);
        } else {
          ink.drawImage(layer.dot, x - s / 2, y - s / 2, s, s);
        }
      }
    }
  }

  // ---- Far behind the snow, now and then: Santa, and three of the game's planes in Christmas colours ----

  var AWAY_S = 25;                  // how long nobody flies by
  var FRAME = [360, 144, 6], PLANE = [120, 95];   // the sleigh's picture, in six steps of the gallop; a plane's
  // Each plane's place beside the sleigh and the flight's reach ahead and behind, in the picture's pixels, and how far down
  // the window each flight in turn passes. A narrow window has them in single file between the header and the headline.
  var BROAD = { planes: [[-125, -52], [205, 148], [-150, 78]], ahead: 365, behind: 155, lanes: [0.12, 0.17, 0.09], climb: 0.05 };
  var NARROW = { planes: [[-132, 12], [370, 22], [-250, 36]], ahead: 495, behind: 255, lanes: [0], climb: 0 };
  var flyers = null, asked = false, setOff = 0;

  // Asked for only once the page itself has loaded, and only for a visitor who will see it move.
  function callFlyers() {
    if (asked || document.readyState !== 'complete') return;
    asked = true;
    var picture = new Image();
    picture.onload = function () { flyers = picture; setOff = clock; };
    picture.src = 'winter-santa.webp';
  }

  function flyBy() {
    var narrow = wide < 860, group = narrow ? NARROW : BROAD, size = (narrow ? 96 : clamp(wide * 0.19, 170, 240)) / FRAME[0];
    var speed = clamp(wide * 0.045, 24, 50), lasts = (wide + (group.ahead + group.behind) * size) / speed;
    var since = clock - setOff, t = since % (lasts + AWAY_S);
    if (t > lasts) return;
    var lane = narrow ? 58 : high * (group.lanes[Math.floor(since / (lasts + AWAY_S)) % group.lanes.length] + group.climb * (0.4 - t / lasts));
    var x = t * speed - group.ahead * size, y = lane - FRAME[1] * size / 2;
    ink.globalAlpha = 0.9;
    function put(sx, sy, w, h, dx, dy, phase, sway) {
      var turn = -0.035 + sway * Math.sin(clock * 1.1 + phase), c = Math.cos(turn) * scale, n = Math.sin(turn) * scale;
      ink.setTransform(c, n, -n, c, (x + (dx + w / 2) * size) * scale, (y + (dy + h / 2) * size + (narrow ? 1.5 : 3) * Math.sin(clock * 1.4 + phase)) * scale);
      ink.drawImage(flyers, sx, sy, w, h, -w * size / 2, -h * size / 2, w * size, h * size);
    }
    group.planes.forEach(function (at, i) { put(i * PLANE[0], FRAME[1] * FRAME[2], PLANE[0] - 1, PLANE[1], at[0], at[1], 2 + i * 2.1, 0.05); });
    put(0, FRAME[1] * (Math.floor(clock * 7) % FRAME[2]), FRAME[0], FRAME[1], 0, 0, 0, 0.015);
    ink.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---- The snow that settles: a cap along the top edge of each box, on one sheet over the page ----

  var sheet, caps = [], stale = true;

  function addCaps() {
    var defs = svg('defs', {}, svg('svg', { width: 0, height: 0 }, sheet));
    KINDS.forEach(function (kind, k) {
      // White, shading to a cold tint at the lip.
      var fade = svg('linearGradient', { id: 'winter-snow-' + k, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: -kind.rise[1] * 0.55, y2: kind.lip }, defs);
      svg('stop', { offset: 0, 'stop-color': '#fff' }, fade);
      svg('stop', { offset: 1, 'stop-color': '#d6e4f6' }, fade);
      Array.prototype.forEach.call(document.querySelectorAll(kind.on), function (element) {
        var root = svg('svg', { width: 1, height: 1 }, sheet);
        caps.push({
          on: element, kind: kind, seed: 11 + caps.length * 18, root: root, x: 0, y: 0, w: 0, h: 0, round: 0,
          built: 0, drawn: -1, first: true, wait: 0, near: true,
          shades: kind.shade ? SHADES.map(function (one) { return svg('path', { fill: '#4068a8', opacity: one[1] }, root); }) : [],
          snow: svg('path', { fill: 'url(#winter-snow-' + k + ')' }, root),
          line: svg('path', { fill: 'none', stroke: '#a0bee4', 'stroke-width': 1, 'stroke-linejoin': 'round' }, root),
          top: kind.edged ? svg('path', { fill: 'none', stroke: '#a8c2e6', 'stroke-width': 0.75 }, root) : null
        });
      });
    });
  }

  // Where each box is now; its snow is shaped again only when the box itself has changed.
  function place() {
    stale = false;
    var origin = sheet.getBoundingClientRect();
    var boxes = caps.map(function (cap) {
      var r = cap.on.getBoundingClientRect(), pad = (cap.kind.pad || 0) * r.height, round = cap.kind.round;
      if (round === undefined) {
        var said = getComputedStyle(cap.on).borderTopLeftRadius;
        round = parseFloat(said) * (/%/.test(said) ? r.width / 100 : 1) || 0;
      }
      return { x: r.left - origin.left + pad, y: r.top - origin.top + pad, w: r.width - 2 * pad, h: r.height - 2 * pad, round: round };
    });
    caps.forEach(function (cap, i) {
      var box = boxes[i], anew = Math.abs(box.w - cap.w) > 0.5 || box.round !== cap.round;
      cap.x = box.x; cap.y = box.y; cap.w = box.w; cap.h = box.h; cap.round = box.round;
      cap.root.style.transform = 'translate(' + box.x.toFixed(2) + 'px,' + box.y.toFixed(2) + 'px)';
      if (anew) { shape(cap); draw(cap); }
    });
  }

  // The game's cap: three waves for the mounds, scalloped lobes for the lip, thinning to nothing at each end, and turning
  // down with the box's corners. The same seed gives the same snow every time.
  function shape(cap) {
    var kind = cap.kind, w = cap.w, r = Math.min(cap.round, w / 2), next = random(cap.seed);
    var most = kind.lip + kind.shade - 0.5, corner = r > most ? r - Math.sqrt(r * r - (r - most) * (r - most)) : 0;
    var from = Math.max(kind.ends, corner), to = w - from;
    cap.points = [];
    if (to - from < 12) return;
    var size = clamp(kind.rise[1] / 12, 0.2, 2), taper = Math.min(26.7 * size, (to - from) / 2), steps = Math.ceil((to - from) / (size > 0.7 ? 3 : 2));
    var broad = next() * 6.283, middle = next() * 6.283, fine = next() * 6.283, least = 9, highest = -9, i, x, waves = [];
    for (i = 0; i <= steps; i++) {
      x = mix(from, to, i / steps);
      waves[i] = 0.3 * Math.sin(x / (50 * size) + broad) + 0.125 * Math.sin(x / (18.3 * size) + middle) + 0.075 * Math.sin(x / (7 * size) + fine);
      least = Math.min(least, waves[i]); highest = Math.max(highest, waves[i]);
    }
    var lobe = from, end = from + mix(26.7, 56.7, next()) * size, deep = mix(0.45, 1, next());
    for (i = 0; i <= steps; i++) {
      x = mix(from, to, i / steps);
      while (x > end && end < to) { lobe = end; end = Math.min(to, lobe + mix(26.7, 56.7, next()) * size); deep = mix(0.45, 1, next()); }
      var thin = Math.pow(clamp(Math.min(x - from, to - x) / taper, 0, 1), 0.6);
      var gap = x < r ? r - x : x > w - r ? x - (w - r) : 0;
      cap.points.push({
        x: x, edge: gap ? r - Math.sqrt(Math.max(0, r * r - gap * gap)) : 0, thin: thin,
        rise: thin * mix(kind.rise[0], kind.rise[1], (waves[i] - least) / (highest - least || 1)),
        hang: thin * kind.lip * (0.28 + 0.72 * deep * Math.pow(Math.max(0, Math.sin(Math.PI * clamp((x - lobe) / (end - lobe), 0, 1))), 0.7))
      });
    }
    cap.deepest = most;
  }

  function cover(cap) {
    var t = clamp(cap.built, 0, 1);
    return cap.first ? 1 - (1 - t) * (1 - t) : t;
  }

  function low(cap, p, c) { return Math.min(p.edge + p.hang * Math.min(1, c * 1.6), cap.deepest); }

  function draw(cap) {
    var c = cover(cap), points = cap.points, up = '', down = '', back = '', shades = ['', '', '', ''];
    cap.drawn = c;
    cap.root.style.opacity = clamp(c * 10, 0, 1);
    for (var i = 0; i < points.length; i++) {
      var p = points[i], x = p.x.toFixed(1), y = low(cap, p, c), k = cap.kind.shade * p.thin * c;
      up += (i ? 'L' : 'M') + x + ' ' + Math.min(p.edge - p.rise * c, y).toFixed(2);
      down += (i ? 'L' : 'M') + x + ' ' + y.toFixed(2);
      back = 'L' + x + ' ' + y.toFixed(2) + back;
      for (var j = 0; j < cap.shades.length; j++) shades[j] += (i ? 'L' : 'M') + x + ' ' + (y + k * SHADES[j][0]).toFixed(2);
    }
    cap.snow.setAttribute('d', up && up + back + 'Z');
    cap.line.setAttribute('d', down);
    if (cap.top) cap.top.setAttribute('d', up);
    cap.shades.forEach(function (path, n) { path.setAttribute('d', shades[n] && shades[n] + back + 'Z'); });
  }

  // The snow breaks where it lies and the pieces fall, each in its own time; then it builds up from nothing.
  function shed(cap) {
    var c = cover(cap), points = cap.points;
    if (still.matches || !points || points.length < 6 || c < LEAST) return;
    var pieces = clamp(Math.round((points[points.length - 1].x - points[0].x) / 20), 4, 24), first = 0;
    for (var n = 1; n <= pieces; n++) {
      var last = n === pieces ? points.length - 1 : Math.round((points.length - 1) * (n + (Math.random() - 0.5) * 0.7) / pieces);
      if (last - first < 2) continue;
      piece(cap, points.slice(first, last + 1), c);
      first = last;
    }
    cap.first = false;
    cap.built = 0;
    cap.wait = REST_MS;
    draw(cap);
  }

  function piece(cap, points, c) {
    var left = points[0].x, right = points[points.length - 1].x, middle = (left + right) / 2, over = [], under = [], topmost = 99, lowest = -99;
    points.forEach(function (p) {
      // A lump: what lay there, with its broken ends rounded off.
      var side = clamp((p.x - left) / (right - left || 1), 0.03, 0.97), whole = Math.pow(Math.sin(Math.PI * side), 0.5);
      var y1 = p.edge - p.rise * c, y2 = low(cap, p, c), centre = (y1 + y2) / 2, half = Math.max(2.2, (y2 - y1) / 2 + 1) * whole;
      over.push([p.x - middle, centre - half]);
      under.unshift([p.x - middle, centre + half]);
      topmost = Math.min(topmost, centre - half); lowest = Math.max(lowest, centre + half);
    });
    // One soft line round it, through the middles between its points.
    var d = '', ring = over.concat(under);
    ring.forEach(function (at, i) {
      var to = ring[(i + 1) % ring.length], mid = ((at[0] + to[0]) / 2).toFixed(1) + ' ' + ((at[1] + to[1]) / 2).toFixed(1);
      if (!i) d = 'M' + ((ring[ring.length - 1][0] + at[0]) / 2).toFixed(1) + ' ' + ((ring[ring.length - 1][1] + at[1]) / 2).toFixed(1);
      d += 'Q' + at[0].toFixed(1) + ' ' + at[1].toFixed(1) + ' ' + mid;
    });
    var root = svg('svg', { width: 1, height: 1 }, sheet);
    var paint = { fill: cap.snow.getAttribute('fill'), stroke: '#7aa0d4', 'stroke-width': 0.8 };
    paint.d = d + 'Z';
    svg('path', paint, root);
    delete paint.d;
    for (var crumb = 0; crumb < 2; crumb++) {
      paint.cx = ((Math.random() - 0.5) * 26).toFixed(1); paint.cy = (topmost - 2 - Math.random() * 12).toFixed(1); paint.r = (0.9 + Math.random() * 1.2).toFixed(1);
      svg('circle', paint, root);
    }
    root.style.transformOrigin = '0 ' + ((topmost + lowest) / 2).toFixed(1) + 'px';
    var at = 'translate(' + (cap.x + middle).toFixed(1) + 'px,', drop = 90 + Math.random() * 110, turn = (Math.random() - 0.5) * 70;
    var slide = 'translate(' + (cap.x + middle + (Math.random() - 0.5) * 22).toFixed(1) + 'px,';
    root.animate([
      { transform: at + cap.y.toFixed(1) + 'px) rotate(0deg)', opacity: 1 },
      { opacity: 1, offset: 0.6 },
      { transform: slide + (cap.y + drop).toFixed(1) + 'px) rotate(' + turn.toFixed(0) + 'deg)', opacity: 0 }
    ], { duration: 700 + Math.random() * 350, delay: Math.random() * 130, easing: 'cubic-bezier(.45,.05,.8,.6)', fill: 'both' }).onfinish = function () {
      root.parentNode.removeChild(root);
    };
  }

  // What was clicked: the snow itself, or else the smallest box with snow around it.
  function touched(target, x, y) {
    if (x !== null) {
      var origin = sheet.getBoundingClientRect(), px = x - origin.left, py = y - origin.top;
      for (var i = 0; i < caps.length; i++) {
        var cap = caps[i];
        if (px >= cap.x && px <= cap.x + cap.w && py >= cap.y - cap.kind.rise[1] - 3 && py <= cap.y) return shed(cap);
      }
    }
    for (var node = target; node && node.nodeType === 1; node = node.parentNode) {
      for (var j = 0; j < caps.length; j++) if (caps[j].on === node || (caps[j].on.parentNode === node && node.matches('a'))) return shed(caps[j]);
    }
  }

  // A mouse lets the snow fall as it is pressed. A finger, as it is lifted: one that goes on to scroll the page is no tap.
  function listen() {
    var finger = null, quiet = { passive: true, capture: true };
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') { if (e.button === 0) touched(e.target, e.clientX, e.clientY); return; }
      finger = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
    }, quiet);
    document.addEventListener('pointercancel', function () { finger = null; }, quiet);
    document.addEventListener('pointerup', function (e) {
      if (finger && Math.abs(e.clientX - finger.x) + Math.abs(e.clientY - finger.y) < 12) touched(e.target, e.clientX, e.clientY);
      finger = null;
    }, quiet);
    document.addEventListener('click', function (e) { if (e.detail === 0) touched(e.target, null, null); }, quiet);
  }

  // ---- One clock for both; it stops while the page is hidden, and for a visitor who asks for less motion ----

  var running = 0, before = 0, scrolled = -999;

  function frame(now) {
    running = requestAnimationFrame(frame);
    var ms = now - before;
    if (lazy && ms < 30) return;
    before = now;
    ms = clamp(ms, 0, 100);
    if (stale) place();
    clock += ms / 1000;
    snowfall();
    // Snow does not settle while the page is scrolled: drawing it then cost a slow phone one frame in eight.
    if (now - scrolled < 150) return;
    for (var i = 0, drawn = 0; i < caps.length; i++) {
      var cap = caps[i];
      if (cap.wait > 0) { cap.wait -= ms; continue; }
      if (cap.built < 1) cap.built = Math.min(1, cap.built + ms / (cap.first ? FIRST_MS : AGAIN_MS));
      var c = cover(cap);
      // One out of sight is drawn in bigger steps, so that it is there when it is scrolled to.
      if (drawn < 3 && c !== cap.drawn && (c === 1 || c - cap.drawn > (cap.near ? 0.03 : 0.2))) { draw(cap); drawn++; }
    }
  }

  function run() {
    var go = !document.hidden && !still.matches;
    sky.style.display = still.matches ? 'none' : '';
    if (go) callFlyers();
    if (go && !running) { before = performance.now(); running = requestAnimationFrame(frame); }
    if (!go && running) { cancelAnimationFrame(running); running = 0; }
    if (still.matches) {
      place();
      caps.forEach(function (cap) { cap.built = 1; cap.wait = 0; draw(cap); });
    }
  }

  function changed() {
    scatter();
    stale = true;
    if (!running && !document.hidden) requestAnimationFrame(place);
  }

  function start() {
    var style = document.createElement('style');
    style.textContent =
      'body{position:relative;isolation:isolate}' +
      '.winter-sky,.winter-snow,.winter-snow *{pointer-events:none}' +
      '.winter-sky{position:fixed;z-index:-1;left:0;top:0;width:100%;height:100vh}' +
      '.winter-snow{position:absolute;z-index:1;left:0;top:0;width:100%;height:100%;overflow:hidden}' +
      '.winter-snow svg{position:absolute;left:0;top:0;overflow:visible}' +
      '@media print{.winter-sky,.winter-snow{display:none}}';
    sky = document.createElement('canvas');
    ink = sky.getContext('2d');
    sheet = document.createElement('div');
    if (!ink) return;
    style.className = 'winter-style';
    sky.className = 'winter-sky';
    sheet.className = 'winter-snow';
    sky.setAttribute('aria-hidden', 'true');
    sheet.setAttribute('aria-hidden', 'true');
    document.head.appendChild(style);
    document.body.appendChild(sky);
    document.body.appendChild(sheet);

    addCaps();
    scatter();
    place();
    listen();
    addEventListener('resize', changed);
    addEventListener('scroll', function () { scrolled = performance.now(); }, { passive: true });
    addEventListener('load', function () { changed(); run(); });
    document.addEventListener('visibilitychange', run);
    if (still.addEventListener) still.addEventListener('change', run);
    if (window.ResizeObserver) {
      var watch = new ResizeObserver(changed);
      watch.observe(document.body);
      caps.forEach(function (cap) { watch.observe(cap.on); });
    }
    if (window.IntersectionObserver) {
      var seen = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          caps.forEach(function (cap) { if (cap.on === entry.target) cap.near = entry.isIntersecting; });
        });
      }, { rootMargin: '120px' });
      caps.forEach(function (cap) { seen.observe(cap.on); });
    }
    run();
  }

  try {
    start();
  } catch (error) {
    // Half a winter is worse than none: the page goes back to what it was.
    [].forEach.call(document.querySelectorAll('.winter-sky,.winter-snow,.winter-style'), function (node) { node.parentNode.removeChild(node); });
    if (running) cancelAnimationFrame(running);
  }
})();
