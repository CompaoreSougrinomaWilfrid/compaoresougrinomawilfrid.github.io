/* The page /write/ prepares files in the browser, then opens GitHub on the right screen.
   Nothing you type here is sent anywhere by this script. */
(function () {
  "use strict";
  function id(n) { return document.getElementById(n); }
  function all(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }
  var desk = id("desk"), repo = "https://github.com/" + desk.dataset.repo, branch = desk.dataset.branch;

  function two(n) { return (n < 10 ? "0" : "") + n; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }
  /* "L'été, déjà ?" becomes "l-ete-deja". Long titles are cut between two words. */
  function slug(s, max) {
    s = s.replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return s.length <= (max || 60) ? s : s.slice(0, (max || 60) + 1).replace(/-[^-]*$/, "").slice(0, max || 60);
  }
  /* A string written as in JSON is also valid in YAML: quotes and colons in a title are safe. */
  function quote(s) { return JSON.stringify(s); }

  /* ---- Tabs ---- */
  var tabs = all("[role=tab]", desk);
  function panel(t) { return t.getAttribute("aria-controls"); }
  function open(tab, focus) {
    tabs.forEach(function (t) { var on = t === tab; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; id(panel(t)).hidden = !on; });
    if (focus) tab.focus();
    history.replaceState(null, "", "#" + panel(tab));
  }
  function arrive() { tabs.forEach(function (t) { if ("#" + panel(t) === location.hash) open(t); }); }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { open(t); });
    t.addEventListener("keydown", function (e) {
      var step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (step) { e.preventDefault(); open(tabs[(i + step + tabs.length) % tabs.length], true); }
    });
  });
  arrive(); window.addEventListener("hashchange", arrive);

  all("[data-copy]").forEach(function (b) {
    var label = b.textContent;
    b.addEventListener("click", function () {
      navigator.clipboard.writeText(id(b.dataset.copy).textContent).then(function () { b.textContent = "Copié"; setTimeout(function () { b.textContent = label; }, 1800); });
    });
  });

  /* ---- Is my change online? ----
     After a visit to GitHub, the page looks for a newer version of itself every 15 seconds,
     and asks GitHub how the publication is going. It gives up after 15 minutes. */
  var state = id("state"), built = new Date(desk.dataset.built), timer = 0, spent = 0, failed = 0;
  function say(text, href, label, done) {
    state.textContent = text; state.classList.toggle("is-new", !!done);
    if (href) { var a = document.createElement("a"); a.href = href; a.textContent = label; state.append(" ", a); }
  }
  function version() { say("Version en ligne\u00a0: " + built.toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) + "."); }
  function start() { spent = 0; if (!timer) timer = setInterval(look, 15000); }
  function stop() { clearInterval(timer); timer = 0; }
  function follow() { start(); say("J’attends ta modification. Sur GitHub, termine par «\u00a0Commit\u00a0changes\u00a0»."); }
  function look() {
    if (document.hidden) return;
    spent += 15;
    fetch(location.pathname + "?" + Date.now(), { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (html) {
      var m = /data-built="([^"]+)"/.exec(html), when = m && new Date(m[1]);
      if (when > built) return arrived(html, when);
      if (timer && spent >= 900) { stop(); return say("Rien de nouveau depuis 15 minutes.", repo + "/actions", "Voir les mises en ligne sur GitHub"); }
      if (spent % 30) progress();
    }).catch(function () { /* offline: try again later */ });
  }
  function progress() {
    fetch("https://api.github.com/repos/" + desk.dataset.repo + "/actions/runs?per_page=5").then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
      var runs = d.workflow_runs || [], run = runs.filter(function (r) { return /pages/i.test(r.name); })[0] || runs[0];
      if (!run || new Date(run.created_at) <= built || run.id === failed) return;
      if (run.conclusion === "failure") { stop(); failed = run.id; return say("La mise en ligne a échoué. Le site garde l’ancienne version.", run.html_url, "Voir l’erreur"); }
      if (!timer) start();
      say(run.status === "completed" ? "GitHub a terminé. La nouvelle version arrive." : "Modification reçue. GitHub reconstruit le site\u00a0: une à deux minutes.");
    }).catch(function () { /* the check above is enough */ });
  }
  /* Browsers keep pages for ten minutes: refresh their copies, so that the links show the new version. */
  function arrived(html, when) {
    var waited = timer, pages = all(".menu a, .bar__name").map(function (a) { return a.href.split("#")[0]; }).filter(function (u, i, list) { return list.indexOf(u) === i; });
    stop(); built = when; id("corriger").innerHTML = new DOMParser().parseFromString(html, "text/html").getElementById("corriger").innerHTML;
    return Promise.all(pages.map(function (u) { return fetch(u, { cache: "reload" }).catch(function () {}); })).then(function () {
      if (waited) say("Ta modification est en ligne.", document.querySelector(".bar__name").href, "Voir le site", true); else version();
    });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && timer) look(); });
  desk.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (a && a.href.indexOf(repo) === 0) { a.target = "_blank"; a.rel = "noopener"; if (!state.contains(a)) follow(); }
  });
  version(); look();                                 /* also catches a change sent from the computer */

  /* Opens GitHub on a new file. Very long content does not fit in an address: it is copied instead. */
  function create(dir, file, body) {
    var url = repo + "/new/" + branch + "/" + dir + "?filename=" + encodeURIComponent(file), full = url + "&value=" + encodeURIComponent(body);
    follow();
    if (full.length < 7000) { window.open(full, "_blank", "noopener"); return; }
    navigator.clipboard.writeText(body).then(function () {
      say("Le contenu est trop long pour être transmis\u00a0: il est copié. Colle-le dans la page GitHub avec Ctrl+V.");
      window.open(url, "_blank", "noopener");
    });
  }

  /* ---- Text ---- */
  var form = id("text-form"), title = id("text-title");
  function text() {
    var kind = form.querySelector('input[name="kind"]:checked'), value = title.value.trim() || "Titre", name = slug(value) || "note";
    var options = all("[data-line]:checked", form).map(function (box) { return box.dataset.line + "\n"; }).join("");
    return {
      dir: kind.dataset.dir, file: today() + "-" + name + ".md", url: desk.dataset.site + kind.dataset.url + name + "/",
      body: id("template-" + kind.value).textContent.trim().replace("%TITLE%", function () { return quote(value); }).replace("%OPTIONS%\n", options) + "\n"
    };
  }
  function showText() {
    var t = text(), link = id("text-url");
    id("text-name").textContent = t.dir + "/" + t.file; id("text-body").textContent = t.body;
    link.textContent = t.url.replace(/^https?:\/\//, ""); link.href = t.url;
  }
  form.addEventListener("input", showText);
  form.addEventListener("submit", function (e) { e.preventDefault(); var t = text(); create(t.dir, t.file, t.body); });
  showText();

  /* ---- Reading BibTeX ---- */
  var ACCENTS = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", "=": "\u0304", ".": "\u0307", c: "\u0327", v: "\u030c", u: "\u0306", H: "\u030b", k: "\u0328", r: "\u030a", d: "\u0323", b: "\u0331" };
  var SIGNS = {
    ss: "ß", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", aa: "å", AA: "Å", o: "ø", O: "Ø", l: "ł", L: "Ł", i: "ı", j: "ȷ",
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", lambda: "λ", mu: "μ", sigma: "σ", theta: "θ", tau: "τ", ell: "ℓ", infty: "∞", times: "×"
  };
  function plain(s) {
    return s.replace(/\\(['`^"~=.]|[cvuHkrdb](?![a-zA-Z]))\s*(?:\{\s*\\?([a-zA-Z])\s*\}|\\?([a-zA-Z]))/g, function (_, m, a, b) { return (a || b) + ACCENTS[m]; })
      .replace(/\\([a-zA-Z]+)\s?/g, function (all, k) { return SIGNS[k] || (/^(text\w*|emph|math\w*|url|href|em|bf|it)$/.test(k) ? "" : all); })
      .replace(/(^|[^\\])\$/g, "$1").replace(/(^|[^\\])\$/g, "$1").replace(/\\([&%$#_{}])/g, "$1").replace(/---?/g, "–").replace(/``/g, "“").replace(/''/g, "”").replace(/~/g, " ")
      .replace(/[{}]/g, "").replace(/\s+/g, " ").trim().normalize("NFC");
  }
  /* Returns { type, key, fields: name -> value, source: name -> value as written }. */
  function parse(src) {
    var find = /@\s*([a-zA-Z]+)\s*[{(]\s*([^,\s={}]*)\s*,/g, head, i, n = src.length, f = {}, raw = {}, k, v, start;
    while ((head = find.exec(src)) && /^(comment|string|preamble)$/i.test(head[1])) { /* next */ }
    if (!head) return null;
    i = head.index + head[0].length;
    function blank() { while (i < n && /\s/.test(src[i])) i++; }
    function inside(end) {                           /* text up to the closing mark, nested braces included */
      for (var depth = 0, from = ++i; i < n; i++) {
        if (src[i] === "\\") { i++; continue; }
        if (!depth && src[i] === end) break;
        if (src[i] === "{") depth++; else if (src[i] === "}") depth--;
      }
      return src.slice(from, i++);
    }
    for (;;) {
      while (i < n && /[\s,]/.test(src[i])) i++;
      k = /^([\w:.+-]+)\s*=\s*/.exec(src.slice(i, i + 200)); if (!k) break;
      i += k[0].length; start = i; v = "";
      for (;;) {
        if (src[i] === "{") v += inside("}"); else if (src[i] === '"') v += inside('"');
        else { var word = /^[^\s,}#]*/.exec(src.slice(i, i + 200))[0]; if (!word) break; v += word; i += word.length; }
        raw[k[1].toLowerCase()] = src.slice(start, i).replace(/\s+/g, " ");
        blank(); if (src[i] !== "#") break; i++; blank();
      }
      f[k[1].toLowerCase()] = v;
    }
    return { type: head[1].toLowerCase(), key: head[2] || "paper", fields: f, source: raw };
  }
  /* The entry shown on the site: same content, without the abstract, the keywords and the empty fields. */
  function tidy(b) {
    var names = Object.keys(b.source).filter(function (k) { return b.fields[k].trim() && !/^(abstract|keywords?|file|annote|issn|timestamp|bibsource|biburl|mendeley-.*|date-.*|bdsk-.*)$/.test(k); });
    return "@" + b.type + "{" + b.key + ",\n" + names.map(function (k) { return "  " + k + " = " + b.source[k]; }).join(",\n") + "\n}";
  }
  function people(s) {                               /* "Last, First and Last, First" */
    var list = [], depth = 0, from = 0, i;
    for (i = 0; i < s.length; i++) {
      if (s[i] === "{") depth++; else if (s[i] === "}") depth--;
      else if (!depth && /^\sand\s/i.test(s.slice(i, i + 5))) { list.push(s.slice(from, i)); from = i + 4; }
    }
    return list.concat(s.slice(from)).map(function (a) {
      var whole = /^\s*\{[\s\S]*\}\s*$/.test(a), p; a = plain(a);
      if (/^others$/i.test(a)) return "et al.";
      p = whole ? [a] : a.split(/\s*,\s*/); return p.length === 1 ? a.replace(/,/g, "") : p.length === 2 ? p[1] + " " + p[0] : p[2] + " " + p[0] + " " + p[1];
    }).filter(Boolean);
  }
  function arxiv(f) {
    var m, places = [f.eprint, f.journal, f.url, f.note, f.howpublished, f.doi, f.volume, f.number], i;
    if (/^\s*\{?\d{4}\.\d{4,5}(v\d+)?\}?\s*$/.test(f.eprint || "")) return /\d{4}\.\d{4,5}/.exec(f.eprint)[0];
    for (i = 0; i < places.length; i++) { m = /arxiv(?:\.org\/(?:abs|pdf|html)\/|[\s:.\/]*(?:preprint|arxiv)?[\s:.]*)(\d{4}\.\d{4,5})/i.exec(places[i] || ""); if (m) return m[1]; }
    return "";
  }

  /* ---- Publication ---- */
  var paper = id("paper-form"), bib = id("paper-bib"), entry = "", month = "";
  function field(n) { return id("paper-" + n); }
  function get(n) { return field(n).value.replace(/\s+/g, " ").trim(); }
  bib.addEventListener("input", function () {
    var b = parse(bib.value), f, where, year, preprint; entry = month = "";
    if (b && b.fields.title) {
      f = b.fields; where = plain(f.booktitle || f.journal || ""); year = (/\d{4}/.exec(f.year || f.date || "") || [""])[0]; preprint = !where || /arxiv|^corr$/i.test(where);
      entry = tidy(b); month = plain(f.month || (/^\d{4}-(\d\d)/.exec(f.date || "") || [])[1] || "");
      field("title").value = plain(f.title); field("authors").value = people(f.author || "").join(", ");
      field("venue").value = preprint ? "arXiv preprint" : where.replace(new RegExp("^(in\\s+)?" + year + "\\s+", "i"), "");
      field("short").value = preprint ? "arXiv" : ((/\(([A-Z][\w& -]{1,14})\)/.exec(where) || [])[1] || "").replace(/\s*(19|20)\d\d$/, "");
      field("year").value = year; field("arxiv").value = arxiv(f);
      field("doi").value = plain(f.doi || "").replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, "").replace(/^10\.48550\/arxiv\..*$/i, "");
    }
    showPaper();
  });
  /* The date in the name of the file sets the order of the list. */
  function when() {
    var y = get("year"), k = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(month.slice(0, 3).toLowerCase()), a = /^(\d\d)(\d\d)\./.exec(get("arxiv"));
    if (!/^\d{4}$/.test(y)) return today();
    if (/^\d{1,2}$/.test(month) && +month >= 1 && +month <= 12) return y + "-" + two(+month) + "-01";
    if (month.length > 2 && k >= 0 && k % 3 === 0) return y + "-" + two(k / 3 + 1) + "-01";
    if (a && +a[2] >= 1 && +a[2] <= 12 && "20" + a[1] === y) return y + "-" + a[2] + "-01";
    return y === String(new Date().getFullYear()) ? today() : y + "-01-01";
  }
  function sheet() {
    var names = get("authors").split(/\s*,\s*/).filter(Boolean);
    return {
      dir: "_publications", file: when() + "-" + (slug(get("title")) || "paper") + ".md", names: names,
      body: "---\ntitle: " + quote(get("title")) + "\nauthors: [" + names.map(quote).join(", ") + "]\nvenue: " + quote(get("venue")) + "\nshort: " + quote(get("short")) +
        "\nyear: " + (/^\d{4}$/.test(get("year")) ? get("year") : new Date().getFullYear()) + "\narxiv: " + quote(get("arxiv")) + "\ndoi: " + quote(get("doi")) + '\ncode: ""\nmore: ""\nsummary: ' + quote(get("summary")) +
        (entry ? "\nbibtex: |\n" + entry.replace(/^/gm, "  ") : '\nbibtex: ""') + "\n---\n"
    };
  }
  function showPaper() {
    var s = sheet(), name = slug(get("title"));
    id("paper-name").textContent = s.dir + "/" + s.file; id("paper-body").textContent = s.body;
    id("paper-known").hidden = !name || !all("#papers span").some(function (p) { return slug(p.textContent) === name; });
  }
  paper.addEventListener("input", function (e) { if (e.target !== bib) showPaper(); });
  paper.addEventListener("submit", function (e) { e.preventDefault(); var s = sheet(); create(s.dir, s.file, s.body); });
  id("paper-news").addEventListener("click", function () {
    if (!paper.reportValidity()) return;
    var names = sheet().names.filter(function (n) { return !/Compaor/i.test(n); }), last = names.pop(), number = get("arxiv"), preprint = /arxiv/i.test(get("venue"));
    var link = number ? "[" + get("title") + "](https://arxiv.org/abs/" + number + ")" : get("doi") ? "[" + get("title") + "](https://doi.org/" + get("doi") + ")" : "“" + get("title") + "”";
    var head = preprint ? "New preprint on arXiv" : "Paper accepted at " + (get("short") || get("venue")) + " " + get("year");
    var body = (preprint ? "Our paper " + link + " is now on arXiv." : "Our paper " + link + " has been accepted at " + get("venue") + ".") + (last ? " It is joint work with " + (names.length ? names.join(", ") + " and " : "") + last + "." : "");
    create("_news", today() + "-" + slug(head) + ".md", "---\ntitle: " + quote(head) + "\n---\n\n" + body + "\n");
  });
  showPaper();

  /* ---- Image ---- */
  var file = id("image-file"), view = new Image(), saved = "", address = "", job = 0;
  view.alt = "Aperçu de l’image prête"; id("image-view").append(view);
  function size(b) { return b > 1e6 ? (b / 1e6).toFixed(1).replace(".", ",") + " Mo" : Math.max(1, Math.round(b / 1e3)) + " Ko"; }
  function portrait() { return document.querySelector('input[name="use"]:checked').value === "portrait"; }
  function safe(s) { return s.trim().replace(/"/g, "&quot;"); }
  function line() {
    var caption = safe(id("image-caption").value);
    id("image-line").textContent = "{% include image.html file=\"" + saved + "\" alt=\"" + safe(id("image-alt").value) + "\"" + (caption ? " caption=\"" + caption + "\"" : "") + " %}";
  }
  function ready(blob, name, before, mine) {
    if (mine !== job) return;                        /* another image was chosen in the meantime */
    if (address) URL.revokeObjectURL(address);
    address = URL.createObjectURL(blob); saved = name;
    view.src = address; id("image-save").href = address; id("image-save").download = name;
    id("image-size").textContent = name + "\u00a0: " + size(before) + " au départ, " + size(blob.size) + " maintenant.";
    id("image-text").hidden = portrait(); id("image-portrait").hidden = !portrait();
    id("image-error").hidden = true; id("image-ready").hidden = false; line();
  }
  function prepare() {
    var f = file.files[0], mine = ++job; if (!f) return;
    var base = slug(f.name.replace(/\.[^.]+$/, ""), 40) || "image", crop = portrait();
    if (!crop && /svg|gif/.test(f.type)) return ready(f, base + (/svg/.test(f.type) ? ".svg" : ".gif"), f.size, mine);
    var img = new Image(), source = URL.createObjectURL(f); img.src = source;
    img.decode().then(function () {
      var c = document.createElement("canvas"), g = c.getContext("2d"), w = img.naturalWidth, h = img.naturalHeight, k;
      function paper() { g.globalCompositeOperation = "destination-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
      if (crop) {                                    /* 4:5, a little above the middle */
        c.width = 900; c.height = 1125; k = Math.max(900 / w, 1125 / h); g.imageSmoothingQuality = "high";
        g.drawImage(img, (900 - w * k) / 2, (1125 - h * k) * 0.3, w * k, h * k); paper(); URL.revokeObjectURL(source);
        return c.toBlob(function (b) { ready(b, "portrait.jpg", f.size, mine); }, "image/jpeg", 0.86);
      }
      k = Math.min(1, 1600 / w); c.width = Math.round(w * k); c.height = Math.round(h * k); g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(source);
      function jpeg() { paper(); c.toBlob(function (b) { if (k === 1 && f.type === "image/jpeg" && b.size >= f.size) b = f; ready(b, base + ".jpg", f.size, mine); }, "image/jpeg", 0.82); }
      if (f.type !== "image/png") return jpeg();
      c.toBlob(function (b) { if (k === 1 && f.size <= b.size) b = f; if (b.size > 6e5) jpeg(); else ready(b, base + ".png", f.size, mine); }, "image/png");   /* charts stay sharp */
    }).catch(function () { if (mine === job) { id("image-ready").hidden = true; id("image-error").hidden = false; } });
  }
  file.addEventListener("change", prepare);
  all('input[name="use"]').forEach(function (r) { r.addEventListener("change", prepare); });
  id("image-alt").addEventListener("input", line); id("image-caption").addEventListener("input", line);
})();
