// George Sichinga — small enhancements. The page works fully without this file.
//
// Typing effect for the intro:
//  * On load, only the greeting ("Hi, I'm George.") types itself out.
//    The other lines are readable straight away.
//  * Hovering a line with the mouse types that line again.
//  * Screen readers always get the full text once, and people who ask
//    their device for reduced motion just see plain text.

(function () {
  "use strict";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var paragraphs = document.querySelectorAll("[data-type]");
  if (!paragraphs.length) return;

  var SPEED_MS = 22;  // base delay between characters
  var JITTER_MS = 30; // random extra delay, so it feels like a person typing

  // One caret and one "who is typing" record for the whole page,
  // so there can never be two blinking cursors at once.
  var caret = document.createElement("span");
  caret.className = "caret";
  caret.setAttribute("aria-hidden", "true");
  var active = null; // { p, timer }

  // Build three layers inside each paragraph:
  //   1. .sr-only    — the full text, read by screen readers
  //   2. .type-ghost — the full text, invisible, so the paragraph keeps its height
  //   3. .type-live  — what has been "typed" so far, drawn on top of the ghost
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
    live.textContent = text;

    p.appendChild(sr);
    p.appendChild(ghost);
    p.appendChild(live);
    p._text = text;
    p._live = live;
  });

  // Stop whatever is typing and show its full text.
  function finish() {
    if (!active) return;
    clearTimeout(active.timer);
    active.p._live.textContent = active.p._text;
    active = null;
    caret.remove();
  }

  // Type one paragraph from the start.
  function type(p) {
    finish();
    var i = 0;
    active = { p: p, timer: null };
    (function step() {
      // typed part + caret + the untyped rest (hidden but still taking space),
      // so every line wraps and centres exactly like the full text
      p._live.textContent = p._text.slice(0, i);
      p._live.appendChild(caret);
      var rest = document.createElement("span");
      rest.className = "type-rest";
      rest.textContent = p._text.slice(i);
      p._live.appendChild(rest);
      if (i++ < p._text.length) {
        active.timer = setTimeout(step, SPEED_MS + Math.random() * JITTER_MS);
      } else {
        // leave the caret blinking briefly (3 blinks, set in CSS), then remove it
        active = null;
        setTimeout(function () { if (!active) caret.remove(); }, 3000);
      }
    })();
  }

  // On load: type only the greeting.
  setTimeout(function () { type(paragraphs[0]); }, 300);

  // Hover with a mouse to retype a line. Touch and clicks are ignored,
  // so selecting text to copy it never wipes it.
  paragraphs.forEach(function (p) {
    p.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse" && (!active || active.p !== p)) type(p);
    });
  });
})();
