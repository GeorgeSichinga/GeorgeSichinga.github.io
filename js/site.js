// George Sichinga — small enhancements. The page works fully without this file.
//
// Typing effect for the intro:
//  * On load, the intro paragraphs type themselves out one after another.
//  * Hovering (or tapping) a paragraph types it again.
//  * Screen readers always get the full text at once, and people who ask
//    their device for reduced motion just see the plain text.

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var paragraphs = document.querySelectorAll("[data-type]");
  if (!paragraphs.length || reduceMotion) return;

  var SPEED_MS = 26; // delay between characters

  // Build three layers inside each paragraph:
  //   1. .sr-only    — the full text, read by screen readers
  //   2. .type-ghost — the full text, invisible, so the paragraph keeps its height
  //   3. .type-live  — what the "typist" has written so far, drawn on top
  paragraphs.forEach(function (p) {
    var text = p.textContent.trim();
    p.textContent = "";

    var sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = text;

    var ghost = document.createElement("span");
    ghost.className = "type-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.textContent = text;

    var live = document.createElement("span");
    live.className = "type-live";
    live.setAttribute("aria-hidden", "true");
    live.textContent = text; // visible straight away until typing starts

    p.append(sr, ghost, live);
    p._type = { text: text, live: live, timer: null };
  });

  // Type one paragraph. Returns a Promise that resolves when it is done,
  // so we can chain paragraphs one after another with .then().
  function type(p, keepCaret) {
    var s = p._type;
    clearTimeout(s.timer);
    // only one blinking caret on the page at a time
    document.querySelectorAll(".caret").forEach(function (c) { c.remove(); });
    return new Promise(function (done) {
      var i = 0;
      var caret = document.createElement("span");
      caret.className = "caret";
      function step() {
        s.live.textContent = s.text.slice(0, i);
        s.live.appendChild(caret);
        if (i++ < s.text.length) {
          // a little randomness makes it feel like a person typing
          s.timer = setTimeout(step, SPEED_MS + Math.random() * 40);
        } else {
          if (!keepCaret) caret.remove();
          s.timer = null;
          done();
        }
      }
      step();
    });
  }

  // On load: type every paragraph in order; keep the caret blinking on the last.
  var list = Array.prototype.slice.call(paragraphs);
  list.forEach(function (p) { p._type.live.textContent = ""; });
  list.reduce(function (chain, p, idx) {
    return chain.then(function () { return type(p, idx === list.length - 1); });
  }, new Promise(function (r) { setTimeout(r, 350); }))
    .then(function () { list.forEach(listen); });

  // After the first run, hover or tap a paragraph to type it again.
  function listen(p) {
    function replay() { if (!p._type.timer) type(p, true); }
    p.addEventListener("mouseenter", replay);
    p.addEventListener("click", replay);
  }
})();
