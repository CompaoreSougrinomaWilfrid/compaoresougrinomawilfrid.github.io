/* The control under "Bits per weight".
   The red curve is a smooth signal. The yellow edge is the same signal rounded to 2^n levels.
   If a portrait is set in _config.yml, it is rounded with the same number of bits. */
(function () {
  "use strict";

  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* The signal depends on pixels, not on the width of the screen:
     a phone shows the beginning of it instead of a squeezed copy. */
  function signal(x) {
    var t = 2 * Math.PI * x / 1280;
    var v = 0.55 * Math.sin(1.35 * t + 5.6) + 0.27 * Math.sin(3.4 * t + 2.4) + 0.18 * Math.sin(6.4 * t + 0.4);
    return Math.min(1, Math.max(0, 0.5 + 0.56 * v));
  }

  function round(v, bits) {
    var top = Math.pow(2, bits) - 1;
    return Math.round(v * top) / top;
  }

  /* Outline of the yellow area. Left of `cut` it uses `bits`, right of it `before`. */
  function stairs(w, h, pad, bits, before, cut) {
    var d = "", last = null, x, y;
    for (x = 0; x <= w; x += 1) {
      y = pad + round(signal(x), x <= cut ? bits : before) * (h - 2 * pad);
      y = Math.round(y * 2) / 2;
      if (last === null) d = "M0 0V" + y;
      else if (y !== last) d += "H" + x + "V" + y;
      last = y;
    }
    return d + "H" + w + "V0Z";
  }

  function curve(w, h, pad) {
    var d = "", x;
    for (x = 0; x < w + 5; x += 5) {
      d += (x ? "L" : "M") + Math.min(x, w) + " " + (pad + signal(Math.min(x, w)) * (h - 2 * pad)).toFixed(1);
    }
    return d;
  }

  function sentence(bits) {
    var times = Math.round(320 / bits) / 10;
    return Math.pow(2, bits) + " levels. The update is " + times + " times smaller than at 32 bits.";
  }

  /* Portrait: brightness rounded up or down at random, with the right average.
     This is stochastic rounding, the rule used to quantize the weights in the paper. */
  function Portrait(figure) {
    var img = figure.querySelector("img"), view = document.createElement("canvas"), pen = view.getContext("2d");
    var grey, w, h, cell, dark, light, cache = {}, self = this;
    this.ready = false;

    function color(name) {
      var probe = document.createElement("i"), rgb;
      probe.style.color = "var(" + name + ")"; figure.appendChild(probe);
      rgb = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number); probe.remove();
      return rgb;
    }
    this.load = function () {
      var scale = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
      w = Math.round(img.clientWidth * scale); h = Math.round(img.clientHeight * scale); cell = 2 * scale;
      if (!w || !h) return;
      view.width = w; view.height = h; cache = {};
      var iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih);
      pen.drawImage(img, (w - iw * k) / 2, (h - ih * k) * 0.3, iw * k, ih * k);
      var px = pen.getImageData(0, 0, w, h).data, count = new Uint32Array(256), i;
      grey = new Float32Array(w * h);
      for (i = 0; i < grey.length; i++) {
        grey[i] = 0.2126 * px[4 * i] + 0.7152 * px[4 * i + 1] + 0.0722 * px[4 * i + 2];
        count[grey[i] | 0]++;
      }
      /* Stretch the contrast between the darkest 1% and the brightest 5%. */
      var lo = 0, hi = 255, sum = 0;
      while (lo < 254 && (sum += count[lo]) < grey.length * 0.01) lo++;
      for (sum = 0; hi > lo + 1 && (sum += count[hi]) < grey.length * 0.05;) hi--;
      for (i = 0; i < grey.length; i++) grey[i] = Math.min(1, Math.max(0, (grey[i] - lo) / (hi - lo)));
      dark = color("--ink"); light = color("--yellow");
      if (!view.parentNode) { figure.appendChild(view); figure.classList.add("is-drawn"); }
      self.ready = true;
    };
    function print(bits) {
      if (cache[bits]) return cache[bits];
      var sheet = document.createElement("canvas"), ctx, out, top = Math.pow(2, bits) - 1, x, y, i = 0, j, v, low, t;
      sheet.width = w; sheet.height = h; ctx = sheet.getContext("2d"); out = ctx.createImageData(w, h);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++, i++) {
        v = grey[i] * top; low = Math.floor(v);
        t = (Math.floor(x / cell) * 0.7548776662 + Math.floor(y / cell) * 0.5698402910) % 1;
        t = t < 0.5 ? 2 * t : 2 - 2 * t;
        v = (low + (v - low > t ? 1 : 0)) / top; j = 4 * i;
        out.data[j] = dark[0] + v * (light[0] - dark[0]);
        out.data[j + 1] = dark[1] + v * (light[1] - dark[1]);
        out.data[j + 2] = dark[2] + v * (light[2] - dark[2]);
        out.data[j + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
      return (cache[bits] = sheet);
    }
    this.draw = function (bits, before, share) {
      if (!self.ready) return;
      var cut = Math.round(share * w);
      if (cut < w) pen.drawImage(print(before), 0, 0);
      if (cut > 0) pen.drawImage(print(bits), 0, 0, cut, h, 0, 0, cut, h);
    };
  }

  function start(root) {
    var svg = root.querySelector(".edge"), fill = svg.querySelector(".edge__fill"), line = svg.querySelector(".edge__line");
    var out = root.querySelector(".bits__out"), keys = root.querySelectorAll('input[name^="bits"]');
    var figure = root.querySelector(".portrait"), portrait = figure ? new Portrait(figure) : null;
    var bits = +root.querySelector("input:checked").value, before = bits, frame = 0, w, h, pad = 4;

    function draw(share) {
      fill.setAttribute("d", stairs(w, h, pad, bits, before, share * w));
      if (portrait) portrait.draw(bits, before, share);
    }
    function size() {
      w = Math.ceil(svg.clientWidth); h = Math.round(svg.clientHeight);
      if (!w) return;
      svg.setAttribute("viewBox", "0 0 " + w + " " + h);
      line.setAttribute("d", curve(w, h, pad));
      if (portrait && figure.querySelector("img").complete) portrait.load();
      before = bits; draw(1);
    }
    /* The new value is written from left to right, like a trace on an oscilloscope. */
    function sweep(ms) {
      cancelAnimationFrame(frame);
      if (calm.matches || document.hidden) { before = bits; draw(1); return; }
      var t0 = null;
      frame = requestAnimationFrame(function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
        draw(e);
        if (p < 1) frame = requestAnimationFrame(step); else { before = bits; draw(1); }
      });
    }
    keys.forEach(function (key) {
      key.addEventListener("change", function () {
        before = bits; bits = +key.value;
        out.textContent = sentence(bits);
        sweep(420);
      });
    });
    if (portrait) {
      var img = figure.querySelector("img");
      if (!img.complete) img.addEventListener("load", size);
    }
    size();
    var last = w;
    window.addEventListener("resize", function () {
      if (Math.ceil(svg.clientWidth) !== last) { cancelAnimationFrame(frame); size(); last = w; }
    });
    /* First view: the smooth signal, then its rounded version. */
    if (root.hasAttribute("data-intro") && !calm.matches) {
      before = 8; draw(0);
      setTimeout(function () { sweep(1100); }, 500);
    }
  }

  document.querySelectorAll("[data-quantizer]").forEach(start);
})();
