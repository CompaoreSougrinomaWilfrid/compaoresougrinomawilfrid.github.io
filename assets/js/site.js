(function () {
  "use strict";
  document.documentElement.classList.add("js");

  /* Menu on small screens */
  var button = document.querySelector(".bar__menu"), menu = document.getElementById("menu");
  function toggle(open) {
    button.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
  }
  button.addEventListener("click", function () { toggle(button.getAttribute("aria-expanded") !== "true"); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) toggle(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && button.getAttribute("aria-expanded") === "true") { toggle(false); button.focus(); }
  });

  /* Code that scrolls sideways can be reached with the keyboard. */
  document.querySelectorAll("pre").forEach(function (pre) {
    if (pre.scrollWidth > pre.clientWidth) pre.tabIndex = 0;
  });

  /* What this page really cost to download, measured in the browser. */
  window.addEventListener("load", function () {
    setTimeout(function () {
      if (!window.performance || !performance.getEntriesByType) return;
      var bytes = 0;
      performance.getEntriesByType("navigation").concat(performance.getEntriesByType("resource")).forEach(function (r) {
        bytes += r.encodedBodySize || 0;
      });
      var kb = Math.round(bytes / 1000), place = document.getElementById("weight");
      if (kb > 0 && place) place.textContent = "This page weighs " + kb + " KB. " + place.textContent;
    }, 300);
  });
})();
