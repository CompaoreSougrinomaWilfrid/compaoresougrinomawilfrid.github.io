/* Page /write/: opens GitHub's editor on a new file, already named and filled in. */
(function () {
  "use strict";
  var form = document.getElementById("write"), title = document.getElementById("write-title");
  var name = document.getElementById("write-name"), text = document.getElementById("write-text"), copy = document.getElementById("write-copy");

  function two(n) { return (n < 10 ? "0" : "") + n; }
  function slug(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/æ/g, "ae").toLowerCase()
      .replace(/['’]/g, "-").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  }
  function current() {
    var kind = form.querySelector('input[name="kind"]:checked'), now = new Date(), value = title.value.trim() || "Titre";
    var options = [].map.call(form.querySelectorAll("[data-line]:checked"), function (box) { return box.dataset.line + "\n"; }).join("");
    return {
      dir: kind.dataset.dir,
      file: now.getFullYear() + "-" + two(now.getMonth() + 1) + "-" + two(now.getDate()) + "-" + (slug(value) || "note") + ".md",
      /* JSON quoting is valid YAML, so quotes and colons in a title are safe. */
      body: document.getElementById("template-" + kind.value).textContent.trim()
        .replace("%TITLE%", function () { return JSON.stringify(value); })
        .replace("%OPTIONS%\n", options) + "\n"
    };
  }
  function show() {
    var c = current();
    name.textContent = c.dir + "/" + c.file;
    text.textContent = c.body;
  }
  form.addEventListener("input", show);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var c = current();
    window.open("https://github.com/" + form.dataset.repo + "/new/" + form.dataset.branch + "/" + c.dir +
      "?filename=" + encodeURIComponent(c.file) + "&value=" + encodeURIComponent(c.body), "_blank", "noopener");
  });
  copy.addEventListener("click", function () {
    navigator.clipboard.writeText(text.textContent).then(function () { copy.textContent = "Contenu copié"; });
  });
  show();
})();
