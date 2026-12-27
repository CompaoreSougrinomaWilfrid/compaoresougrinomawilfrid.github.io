/* The living part of the site.

   Black squares are devices. The rings are their radio messages, and they add up where they meet.
   The red curve measures the field along the edge of the yellow area; the edge is the same
   measure rounded to 2^n levels. Clicking the yellow area sends a message of your own.

   One clock drives everything, at 30 images per second at most. Nothing is computed for what is
   off screen, in a hidden tab, on pause, or when the visitor asks for less motion. */
(function () {
  "use strict";

  var root = document.documentElement, TAU = 2 * Math.PI;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  function recall(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function keep(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  var paused = calm.matches || recall("paused") === "1";
  var checked = document.querySelector(".bits input:checked");
  var bits = +(recall("bits") || (checked ? checked.value : 2)), before = bits, share = 1;
  var clock = 9, parts = [];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function round(v, n) { var top = Math.pow(2, n) - 1; return Math.round(clamp(v) * top) / top; }
  function random(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  /* The slow signal. Its three parts drift at different speeds, so its shape keeps changing.
     It depends on pixels: a phone shows the beginning of it instead of a squeezed copy. */
  function base(x, t) {
    var a = TAU * x / 1280;
    return 0.5 + 0.54 * (0.55 * Math.sin(1.35 * a + 5.6 - 0.16 * t) + 0.27 * Math.sin(3.4 * a + 2.4 + 0.23 * t) + 0.18 * Math.sin(6.4 * a + 0.4 - 0.41 * t));
  }

  /* ---- A living area ------------------------------------------------------- */

  var LENGTH = 76, SPEED = 118, LIFE = 6.2;           /* wavelength, speed of the rings, seconds they live */

  /* An area is made of up to three sheets: the field in the middle, with one dot per pixel, and its
     moving edges, at the full resolution of the screen. Small sheets keep the site light. */
  function Area(o) { this.o = o; this.sheets = {}; this.rings = []; this.devices = []; this.laid = -9; }

  Area.prototype.sheet = function (name, y, h) {
    var s = this.sheets[name], edge = name !== "mid", k = edge ? Math.min(2, window.devicePixelRatio || 1) : this.o.cell ? 1 : 0;
    if (!s) {
      s = this.sheets[name] = { view: document.createElement("canvas") }; s.pen = s.view.getContext("2d");
      s.view.setAttribute("aria-hidden", "true");      /* the text under the figure says what it shows */
      s.view.className = "live live--" + this.o.name + "-" + name;
      this.o.host.insertBefore(s.view, this.o.host.firstChild);
    }
    s.y = y; s.h = h; s.view.width = Math.max(1, Math.round(this.w * k)); s.view.height = Math.max(1, Math.round(h * k));
    /* 100%, not a number of pixels: at 125% or 150% display scaling the page is 1264.67 px wide, and
       a sheet of 1265 px would add a horizontal scroll bar. */
    s.view.style.cssText = "top:" + y + "px;width:100%;height:" + h + "px" + (edge ? "" : ";image-rendering:pixelated;background:" + this.fill);
    s.pen.setTransform(s.view.width / this.w, 0, 0, s.view.height / h, 0, -y * s.view.height / h);
  };

  Area.prototype.size = function () {
    var o = this.o, box = o.box(), top = box.top || 0, bottom = box.bottom || 0, style = getComputedStyle(root), i, j;
    if (!box.w || !box.h) return;
    this.w = box.w; this.h = box.h;
    this.fill = style.getPropertyValue(o.fill).trim(); this.cell = o.cell && style.getPropertyValue(o.cell).trim();
    this.ink = style.getPropertyValue("--ink").trim(); this.red = style.getPropertyValue("--probe").trim();
    this.line = new Float32Array(Math.ceil(box.w / 2) + 2);
    var lap = top ? 1 : 0;                             /* the sheets overlap by one pixel: no hairline between them */
    this.sheet("mid", top - lap, box.h - top - bottom + lap + (bottom ? 1 : 0));
    if (top) this.sheet("up", 0, top);
    if (bottom) this.sheet("down", box.h - bottom, bottom);
    if (!o.cell) return;

    /* Cells shrink near the text, so that the waves seem to flow around it. */
    var origin = this.sheets[top ? "up" : "mid"].view.getBoundingClientRect(), words = [], blocks = [];
    function add(list, r) { if (r.width > 1) list.push([r.left - origin.left, r.top - origin.top, r.right - origin.left, r.bottom - origin.top]); }
    o.words().forEach(function (el) {
      var range = document.createRange(); range.selectNodeContents(el);
      [].forEach.call(range.getClientRects(), function (r) { add(words, r); });
    });
    (o.blocks || o.words)().forEach(function (el) { add(blocks, el.getBoundingClientRect()); });
    function distance(list, x, y) {
      var best = 1e9, k, r, dx, dy;
      for (k = 0; k < list.length; k++) {
        r = list[k]; dx = Math.max(r[0] - x, 0, x - r[2]); dy = Math.max(r[1] - y, 0, y - r[3]);
        if (dx * dx + dy * dy < best) best = dx * dx + dy * dy;
      }
      return Math.sqrt(best);
    }
    var step = this.step = box.w < 700 ? 13 : 16, floor = box.w < 700 ? 0.42 : 0.26;
    this.nx = Math.ceil(box.w / step); this.ny = Math.ceil(box.h / step);
    this.mask = new Float32Array(this.nx * this.ny);
    for (j = 0; j < this.ny; j++) for (i = 0; i < this.nx; i++)
      this.mask[j * this.nx + i] = floor + (1 - floor) * smooth((distance(words, (i + 0.5) * step, (j + 0.5) * step) - 6) / 90);

    /* Devices settle in the free space, away from the text and from each other. On a small screen
       they also keep out of the paragraphs, where a line can end early. */
    var busy = box.w < 700 || o.blocks ? blocks : words, dice = random(o.seed || 7), wanted = Math.max(2, Math.min(8, Math.round(box.w * box.h / 125000))), tries = 0;
    var again = this.laid > 0 && clock - this.laid > 1;  /* the page changed while the waves were moving: let them go on */
    if (!again) this.rings = [];
    this.devices = [];
    while (this.devices.length < wanted && tries++ < 900) {
      var from = top + (o.clear || 24), x = 24 + dice() * (box.w - 48), y = from + dice() * (box.h - from - bottom - 24), gap = tries < 500 ? 190 : 110;
      if (distance(busy, x, y) < (box.w < 700 ? 13 : 36)) continue;
      if (this.devices.some(function (d) { return Math.hypot((d.x - x) / 1.5, d.y - y) < gap; })) continue;
      this.devices.push({ x: Math.round(x / step) * step, y: Math.round(y / step) * step, next: 0, pace: 4.2 + 4.6 * dice() });
    }
    /* No room, as on some phones: the messages then come from just outside the screen. */
    for (i = this.devices.length; i < 2; i++) this.devices.push({ x: i ? box.w + 14 : -14, y: Math.round((0.3 + 0.45 * i) * box.h), next: 0, pace: 4.6 + dice() });
    this.devices.forEach(function (d) { d.next = again ? clock + 2 * dice() : clock - dice() * d.pace; });
    this.dice = dice; this.laid = clock;
  };

  /* On pause, the ring of a new message appears already drawn. */
  Area.prototype.send = function (x, y, force) {
    this.rings.push({ x: x, y: y, t: paused ? clock - 1.6 : clock, a: force });
    if (this.rings.length > 26) this.rings.shift();
  };

  /* Height of the waves at one point: each message is a short train of rings that fades with distance. */
  Area.prototype.field = function (x, y, signed) {
    var v = 0, k, r, d, s, w;
    for (k = 0; k < this.rings.length; k++) {
      r = this.rings[k]; d = Math.hypot(x - r.x, y - r.y); s = (clock - r.t) * SPEED - d;
      if (s < 0 || s > 3 * LENGTH) continue;
      w = r.a * Math.sin(Math.PI * s / (3 * LENGTH)) * Math.exp(-d / 420) * 1.7;
      v += w * (signed ? Math.sin(TAU * s / LENGTH) : 0.5 - 0.5 * Math.cos(TAU * s / LENGTH));
    }
    return v;
  };

  /* The shape of an edge: the waves measured along a line, then rounded to 2^n levels. */
  Area.prototype.edge = function (s, up) {
    var path = new Path2D(), line = this.line, w = this.w, inner = up ? s.y + s.h : s.y, cut = share * w, last = null, x, i, v, n, now;
    for (i = 0; i < line.length; i++) line[i] = 0.5 + 0.5 * Math.tanh(2.4 * (base(i * 2 + (up ? 700 : 0), clock) - 0.5 + (this.cell ? 0.2 * this.field(i * 2, inner, true) : 0)));
    path.moveTo(0, inner);
    for (x = 0; x <= w; x++) {
      i = x >> 1; v = x & 1 ? (line[i] + line[i + 1]) / 2 : line[i]; n = x < cut || share === 1 ? bits : before;
      now = s.y + 3 + round(v, n) * (s.h - 6);
      if (n < 6) now = Math.round(now);
      if (now !== last) { if (last !== null) path.lineTo(x, last); path.lineTo(x, now); }
      last = now;
    }
    path.lineTo(w, last); path.lineTo(w, inner); path.closePath();
    return path;
  };

  Area.prototype.dots = function (s) {
    var g = s.pen, step = this.step, cut = share * this.w, i, j, x, y, v, d;
    g.fillStyle = this.cell; g.beginPath();
    for (j = Math.floor(s.y / step); j < this.ny && j * step < s.y + s.h; j++) for (i = 0; i < this.nx; i++) {
      x = (i + 0.5) * step; y = (j + 0.5) * step;
      v = this.field(x, y, false); if (v < 0.02) continue;
      d = Math.round(round(v * this.mask[j * this.nx + i], x < cut || share === 1 ? bits : before) * (step - 1));
      if (d > 0) g.rect(Math.round(x - d / 2), Math.round(y - d / 2), d, d);
    }
    g.fill();
  };

  /* The edges move at every beat, the field at every second one. */
  Area.prototype.draw = function (light) {
    if (!this.w) return;
    var self = this, mid = this.sheets.mid, g = mid.pen;
    this.devices.forEach(function (d) {
      while (clock >= d.next) { self.rings.push({ x: d.x, y: d.y, t: d.next, a: 1 }); d.next += d.pace * (0.8 + 0.4 * self.dice()); }
    });
    this.rings = this.rings.filter(function (r) { return clock - r.t < LIFE; });

    if (this.cell && !light) {
      g.clearRect(0, mid.y, this.w, mid.h); this.dots(mid);
      g.fillStyle = this.ink; g.beginPath();
      this.devices.forEach(function (d) {
        var age = self.rings.reduce(function (a, r) { return r.x === d.x && r.y === d.y ? Math.min(a, clock - r.t) : a; }, 9), size = age < 0.18 ? 18 : age < 0.36 ? 14 : 10;
        g.rect(d.x - size / 2, d.y - size / 2, size, size);
      });
      g.fill();
    }
    ["up", "down"].forEach(function (name) {
      var s = self.sheets[name], path, i; if (!s) return;
      g = s.pen; path = self.edge(s, name === "up");
      g.clearRect(0, s.y, self.w, s.h); g.fillStyle = self.fill; g.fill(path);
      if (self.cell) { g.save(); g.clip(path); self.dots(s); g.restore(); }
      if (!self.o.curve || name === "up") return;
      g.strokeStyle = self.red; g.lineWidth = 3; g.lineJoin = "round"; g.beginPath();
      for (i = 0; i < self.line.length; i += 2) g.lineTo(i * 2, s.y + 3 + self.line[i] * (s.h - 6));
      g.stroke();
    });
  };

  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }

  /* ---- Portrait: brightness rounded up or down at random, with the right average.
          This is stochastic rounding, the rule used to quantize the weights in the paper. ---- */

  function Portrait(figure) {
    var img = $("img", figure), view = document.createElement("canvas"), pen = view.getContext("2d"), grey, w, h, cell, cache = {}, self = this, last = "";
    this.visible = true;
    this.size = function () {
      if (!img.complete || !img.naturalWidth) { img.addEventListener("load", function () { self.size(); self.draw(); }, { once: true }); return; }
      var scale = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
      w = Math.round(img.clientWidth * scale); h = Math.round(img.clientHeight * scale); cell = 2 * scale;
      if (!w || !h) return;
      view.width = w; view.height = h; cache = {}; last = "";
      var iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih), px, count = new Uint32Array(256), i;
      try {
        pen.drawImage(img, (w - iw * k) / 2, (h - ih * k) * 0.3, iw * k, ih * k); px = pen.getImageData(0, 0, w, h).data;
      } catch (e) { return; }
      grey = new Float32Array(w * h);
      for (i = 0; i < grey.length; i++) { grey[i] = 0.2126 * px[4 * i] + 0.7152 * px[4 * i + 1] + 0.0722 * px[4 * i + 2]; count[grey[i] | 0]++; }
      var lo = 0, hi = 255, sum = 0;                     /* stretch the contrast: darkest 1%, brightest 5% */
      while (lo < 254 && (sum += count[lo]) < grey.length * 0.01) lo++;
      for (sum = 0; hi > lo + 1 && (sum += count[hi]) < grey.length * 0.05;) hi--;
      for (i = 0; i < grey.length; i++) grey[i] = clamp((grey[i] - lo) / (hi - lo));
      if (!view.parentNode) { figure.appendChild(view); figure.classList.add("is-drawn"); }
    };
    function print(n) {
      if (cache[n]) return cache[n];
      var sheet = document.createElement("canvas"), ctx, out, top = Math.pow(2, n) - 1, x, y, i = 0, v, low, t;
      sheet.width = w; sheet.height = h; ctx = sheet.getContext("2d"); out = ctx.createImageData(w, h);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++, i++) {
        v = grey[i] * top; low = Math.floor(v);
        t = (Math.floor(x / cell) * 0.7548776662 + Math.floor(y / cell) * 0.5698402910) % 1; t = t < 0.5 ? 2 * t : 2 - 2 * t;
        v = (low + (v - low > t ? 1 : 0)) / top;
        out.data[4 * i] = 24; out.data[4 * i + 1] = 33; out.data[4 * i + 2] = 29; out.data[4 * i + 3] = 255 * (1 - v);
      }
      ctx.putImageData(out, 0, 0);
      return (cache[n] = sheet);
    }
    this.draw = function () {
      var key = bits + "/" + before + "/" + share, cut;
      if (!grey || key === last) return;
      last = key; cut = Math.round(share * w); pen.clearRect(0, 0, w, h);
      if (cut < w) pen.drawImage(print(before), cut, 0, w - cut, h, cut, 0, w - cut, h);
      if (cut > 0) pen.drawImage(print(bits), 0, 0, cut, h, 0, 0, cut, h);
    };
  }

  /* ---- Small figures: signals that flow, and packets that travel --------------- */

  function mini(u, t) { return clamp(0.5 + 0.33 * Math.sin(TAU * 1.05 * u + 3.5 - 0.7 * t) + 0.17 * Math.sin(TAU * 2.35 * u + 0.2 + 0.9 * t)); }

  function Wave(g) {
    var d = g.dataset, x0 = +d.x, y0 = +d.y, w = +d.w, h = +d.h, n = +d.bits, area = $(".i-yellow", g), line = $(".i-true", g);
    this.size = function () {};
    this.draw = function () {
      var p = "M" + x0 + " " + y0, c = "", last = null, i, y;
      for (i = 0; i <= w; i++) {
        y = +(y0 + 5 + round(mini(i / w, clock), n) * (h - 10)).toFixed(1);
        if (last === null) p += "V" + y; else if (y !== last) p += "H" + (x0 + i) + "V" + y;
        last = y;
        if (i % 2 === 0) c += (i ? "L" : "M") + (x0 + i) + " " + (y0 + 5 + mini(i / w, clock) * (h - 10)).toFixed(1);
      }
      area.setAttribute("d", p + "H" + (x0 + w) + "V" + y0 + "Z"); line.setAttribute("d", c);
    };
  }

  /* data-path: corners of the route. Packets hop along it; on a lossy route they vanish at the end. */
  function Route(g) {
    var corners = g.dataset.path.split(" ").map(function (p) { return p.split(",").map(Number); });
    var gap = +g.dataset.gap || 50, size = +g.dataset.size || 20, lossy = g.hasAttribute("data-lossy"), shift = +g.dataset.shift || 0, length = 0, legs = [], i;
    for (i = 1; i < corners.length; i++) { legs.push([corners[i - 1], corners[i], length]); length += Math.abs(corners[i][0] - corners[i - 1][0]) + Math.abs(corners[i][1] - corners[i - 1][1]); }
    var count = Math.ceil(length / gap) + 1, packets = [];
    g.textContent = "";
    for (i = 0; i < count; i++) { var r = document.createElementNS("http://www.w3.org/2000/svg", "rect"); r.setAttribute("width", size); r.setAttribute("height", size); g.appendChild(r); packets.push(r); }
    this.size = function () {};
    this.draw = function () {
      for (var i = 0; i < count; i++) {
        var s = (Math.floor((clock * 34 + shift) / 6) * 6 + i * gap) % (count * gap), leg = null, k, x, y, f, r = packets[i];
        if (s > length) { r.setAttribute("visibility", "hidden"); continue; }
        for (k = 0; k < legs.length; k++) if (s >= legs[k][2]) leg = legs[k];
        f = (s - leg[2]) / (Math.abs(leg[1][0] - leg[0][0]) + Math.abs(leg[1][1] - leg[0][1]) || 1);
        x = leg[0][0] + f * (leg[1][0] - leg[0][0]); y = leg[0][1] + f * (leg[1][1] - leg[0][1]);
        r.setAttribute("visibility", "visible"); r.setAttribute("x", x - size / 2); r.setAttribute("y", y - size / 2);
        r.setAttribute("class", lossy && s > length - gap * 0.62 ? "i-off i-dash" : "i-dev");
      }
    };
  }

  /* Training: a flat line learns to follow the points, then starts again. */
  function Fit(path) {
    var goal = path.dataset.fit.split(" ").map(function (p) { return p.split(",").map(Number); }), mid = goal.reduce(function (a, p) { return a + p[1]; }, 0) / goal.length;
    this.size = function () {};
    this.draw = function () {
      var t = (clock / 5.5) % 1, k = 1 - Math.pow(1 - clamp(t / 0.7), 3), p = goal.map(function (q) { return [q[0], mid + k * (q[1] - mid)]; }), d = "M" + p[0], i, a, b, c, e;
      for (i = 0; i < p.length - 1; i++) {                /* smooth curve through the points */
        a = p[i - 1] || p[i]; b = p[i]; c = p[i + 1]; e = p[i + 2] || c;
        d += "C" + (b[0] + (c[0] - a[0]) / 6).toFixed(1) + " " + (b[1] + (c[1] - a[1]) / 6).toFixed(1) + " " + (c[0] - (e[0] - b[0]) / 6).toFixed(1) + " " + (c[1] - (e[1] - b[1]) / 6).toFixed(1) + " " + c[0] + " " + c[1].toFixed(1);
      }
      path.setAttribute("d", d);
    };
  }

  /* ---- Setting up the page ---------------------------------------------------- */

  function watch(part, things) {
    var seen = [], list = [].concat(things), eye = new IntersectionObserver(function (changes) {
      changes.forEach(function (c) { seen[list.indexOf(c.target)] = c.isIntersecting; });
      part.visible = seen.some(Boolean); if (part.visible) part.draw();
    }, { rootMargin: "60px" });
    parts.push(part); part.visible = false; list.forEach(function (el) { eye.observe(el); });
  }

  var edge = $("main .edge:not(.demo .edge)"), foot = $(".foot");
  if (edge) {
    var sky = new Area({
      host: document.body, name: "sky", fill: "--yellow", cell: "--deep", clear: 88, curve: !!$("[data-home]"), seed: $("[data-home]") ? 11 : 5,
      box: function () { var r = edge.getBoundingClientRect(), y = window.scrollY; return { w: root.clientWidth, h: Math.round(r.bottom + y), bottom: Math.round(r.height) }; },
      words: function () { return $$(".bar__name, .menu a, .bar button, .masthead h1, .masthead p, .bits legend, .bits__keys, .masthead .portrait"); }
    });
    sky.size(); sky.draw(); root.classList.add("is-live"); watch(sky, [sky.sheets.mid.view, sky.sheets.down.view]);

    document.addEventListener("pointerdown", function (e) {
      var y = e.clientY + window.scrollY;
      if (e.button || y > sky.h || e.target.closest("a, button, input, label, summary")) return;
      sky.send(e.clientX, y, 1.35); if (paused) sky.draw();
    });
    var px = -1e3, py = -1e3;
    document.addEventListener("pointermove", function (e) {
      if (paused || e.pointerType !== "mouse" || !sky.visible) return;
      var y = e.clientY + window.scrollY; if (y > sky.h || Math.hypot(e.clientX - px, y - py) < 95) return;
      if (px > 0) sky.send(e.clientX, y, 0.42); px = e.clientX; py = y;
    }, { passive: true });
  }
  if (foot) {
    var ground = new Area({
      host: foot, name: "foot", fill: "--yellow", cell: "--deep", seed: 23,
      box: function () { return { w: foot.clientWidth, h: foot.offsetHeight, top: Math.min(76, Math.round(foot.clientWidth * 0.12)) }; },
      words: function () { return $$("h2, p, li a", foot); },
      blocks: function () { return $$("section, .foot__end", foot); }
    });
    ground.size(); ground.draw(); foot.classList.add("is-live"); watch(ground, foot);
  }
  $$(".panel").forEach(function (panel) {
    var a = new Area({ host: panel, name: "panel", fill: "--panel", box: function () { var e = Math.min(64, Math.round(panel.clientWidth * 0.11)); return { w: panel.clientWidth, h: panel.offsetHeight, top: e, bottom: e }; } });
    a.size(); a.draw(); panel.classList.add("is-live"); watch(a, panel);
  });
  $$(".demo__stage").forEach(function (stage) {
    var e = $(".edge", stage), a = new Area({ host: stage, name: "stage", fill: "--yellow", curve: true, box: function () { return { w: stage.clientWidth, h: stage.offsetHeight, bottom: e.clientHeight }; } });
    a.size(); a.draw(); stage.classList.add("is-live"); watch(a, stage);
  });
  $$(".portrait").forEach(function (f) { var p = new Portrait(f); p.size(); p.draw(); watch(p, f); });
  $$("[data-wave]").forEach(function (g) { watch(new Wave(g), g.ownerSVGElement); });

  function all(light) { parts.forEach(function (p) { if (p.visible) p.draw(light); }); }
  /* Opening the menu, a longer text, another window size: the areas follow the page before it is painted. */
  function resize() { parts.forEach(function (p) { p.size(); p.draw(); }); }
  function shape() { return document.body.offsetWidth + "x" + document.body.offsetHeight; }
  var known = shape();
  new ResizeObserver(function () { if (known !== shape()) { known = shape(); resize(); } }).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);

  var last = 0, frame = 0, beat = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 31) return;
    clock += Math.min(0.1, (now - last) / 1000); last = now;
    all(++beat % 2);
  }
  /* The packets and the training curve have a still drawing, which stays until the first run. */
  var begun = false;
  function run() {
    cancelAnimationFrame(frame); if (paused) return;
    if (!begun) {
      begun = true;
      $$("[data-route]").forEach(function (g) { watch(new Route(g), g.ownerSVGElement); });
      $$("[data-fit]").forEach(function (g) { watch(new Fit(g), g.ownerSVGElement); });
    }
    last = performance.now(); frame = requestAnimationFrame(tick);
  }

  /* ---- Controls ---------------------------------------------------------------- */

  /* The new precision is written from left to right, like a trace on an oscilloscope. */
  function sweep(ms) {
    function end() { before = bits; share = 1; parts.forEach(function (p) { p.draw(); }); }
    if (paused) return end();
    var t0 = performance.now(); share = 0;
    (function step() {
      var p = Math.min(1, (performance.now() - t0) / ms); share = smooth(p);
      if (p < 1) requestAnimationFrame(step); else end();
    })();
  }
  function say(out) {
    if (out) out.textContent = Math.pow(2, bits) + " levels. The update is " + Math.round(320 / bits) / 10 + " times smaller than at 32 bits.";
  }
  $$(".bits").forEach(function (set) {
    var keys = $$("input", set), out = $(".bits__out", set);
    keys.forEach(function (key) {
      key.checked = +key.value === bits;
      key.addEventListener("change", function () { before = bits; bits = +key.value; keep("bits", bits); say(out); sweep(520); });
    });
    say(out);
  });

  var button = $(".pause");
  function show() { if (!button) return; button.hidden = false; button.setAttribute("aria-pressed", String(paused)); }
  if (button) button.addEventListener("click", function () { paused = !paused; keep("paused", paused ? "1" : "0"); show(); run(); });
  show(); run();

  if ($("[data-home]") && !recall("bits") && !paused) { before = 8; share = 0; setTimeout(function () { sweep(1300); }, 450); }

  /* The result: one hundred cells, one per cent of the energy each. */
  $$(".cells").forEach(function (box) {
    var keys = $$("button", box.parentNode), seen = false;
    function set(low) { box.classList.toggle("is-low", low); keys.forEach(function (k) { k.setAttribute("aria-pressed", String((k.dataset.low === "1") === low)); }); }
    keys.forEach(function (k) { k.addEventListener("click", function () { seen = true; set(k.dataset.low === "1"); }); });
    if (calm.matches) return;
    set(false);
    new IntersectionObserver(function (list, self) {
      if (!list[0].isIntersecting) return;
      self.disconnect(); setTimeout(function () { if (!seen) set(true); }, 900);
    }, { threshold: 0.6 }).observe(box);
  });
})();
