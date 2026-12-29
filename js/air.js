// Lilongwe PM2.5 chart. Reads data/air.json (written daily by the Go program
// in tools/airquality) and draws a small SVG line chart by hand: no library.
//
// How it works, in short:
//   1. fetch() downloads the JSON. If that fails, we show a plain message.
//   2. scale functions turn a day index into an x pixel and a value into a y pixel.
//   3. we build SVG elements (gridlines, line, area, guideline) with those pixels.
//   4. a crosshair follows the mouse, a finger or the arrow keys and shows the value.
//   5. the same numbers go into a table, so nothing depends on hovering.

(function () {
  "use strict";

  var root = document.getElementById("air-chart");
  if (!root) return;
  var msg = root.querySelector(".air-msg");
  var table = document.getElementById("air-table");
  var updated = document.getElementById("air-updated");

  var WHO_24H = 15;   // WHO 2021 guideline for 24-hour mean PM2.5, µg/m³
  var STALE_DAYS = 3; // warn if the data has not been refreshed for this long
  var SVG = "http://www.w3.org/2000/svg";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function fail(text) {
    msg.textContent = text;
    msg.hidden = false;
  }

  // "2026-12-05" -> "5 Dec"
  function shortDate(iso) {
    var p = iso.split("-");
    return Number(p[2]) + " " + MONTHS[Number(p[1]) - 1];
  }

  function el(name, attrs, parent) {
    var node = document.createElementNS(SVG, name);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  fetch("data/air.json", { cache: "no-cache" })
    .then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(function (data) {
      var days = (data && data.days) || [];
      if (days.length < 2) return fail("Air quality data is not available right now. Please check back later.");
      msg.hidden = true;
      fillTable(days);
      showUpdated(data.generated_at);
      draw(days);
      // redraw when the width changes (phone rotation, window resize)
      var t;
      window.addEventListener("resize", function () {
        clearTimeout(t);
        t = setTimeout(function () { draw(days); }, 150);
      });
    })
    .catch(function () {
      fail("Air quality data is not available right now. Please check back later.");
    });

  function showUpdated(iso) {
    if (!updated || !iso) return;
    var when = new Date(iso);
    if (isNaN(when)) return;
    var ageDays = (Date.now() - when.getTime()) / 864e5;
    updated.textContent = "Updated " + when.getUTCDate() + " " + MONTHS[when.getUTCMonth()] + " " + when.getUTCFullYear() + "." +
      (ageDays > STALE_DAYS ? " This data is more than " + STALE_DAYS + " days old." : "");
  }

  function fillTable(days) {
    if (!table) return;
    var body = table.querySelector("tbody");
    body.textContent = "";
    days.slice().reverse().forEach(function (d) {
      var tr = document.createElement("tr");
      var a = document.createElement("td");
      var b = document.createElement("td");
      a.textContent = shortDate(d.date) + " " + d.date.slice(0, 4);
      b.textContent = d.mean.toFixed(1);
      tr.appendChild(a);
      tr.appendChild(b);
      body.appendChild(tr);
    });
  }

  function draw(days) {
    var old = root.querySelector("svg");
    if (old) old.remove();
    var oldTip = root.querySelector(".air-tip");
    if (oldTip) oldTip.remove();

    var W = Math.max(280, root.clientWidth);
    var H = 210;
    var m = { top: 12, right: 64, bottom: 26, left: 30 }; // room for axis and end labels
    var w = W - m.left - m.right;
    var h = H - m.top - m.bottom;

    var values = days.map(function (d) { return d.mean; });
    var max = Math.max.apply(null, values);
    var step = max > 40 ? 10 : 5;
    var yMax = Math.max(WHO_24H + step, Math.ceil(max / step) * step); // always show the guideline

    // scales: data -> pixels
    function x(i) { return m.left + (i / (days.length - 1)) * w; }
    function y(v) { return m.top + h - (v / yMax) * h; }

    var svg = el("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, "aria-hidden": "true", focusable: "false" }, root);

    // horizontal gridlines + y-axis ticks
    for (var v = 0; v <= yMax; v += step) {
      el("line", { x1: m.left, x2: m.left + w, y1: y(v), y2: y(v), class: "air-grid" }, svg);
      el("text", { x: m.left - 8, y: y(v) + 4, class: "air-axis", "text-anchor": "end" }, svg).textContent = v;
    }

    // x-axis labels: first, middle, last day
    [0, Math.floor((days.length - 1) / 2), days.length - 1].forEach(function (i, k) {
      el("text", {
        x: x(i), y: H - 6, class: "air-axis",
        "text-anchor": k === 0 ? "start" : k === 2 ? "end" : "middle"
      }, svg).textContent = shortDate(days[i].date);
    });

    // WHO guideline: dashed reference line, named and numbered at its end
    el("line", { x1: m.left, x2: m.left + w, y1: y(WHO_24H), y2: y(WHO_24H), class: "air-ref" }, svg);
    el("text", { x: m.left + w + 8, y: y(WHO_24H) + 4, class: "air-axis" }, svg).textContent = "WHO " + WHO_24H;

    // area wash + 2px line
    var pts = days.map(function (d, i) { return x(i).toFixed(1) + "," + y(d.mean).toFixed(1); });
    el("path", { d: "M" + x(0) + "," + y(0) + " L" + pts.join(" L") + " L" + x(days.length - 1) + "," + y(0) + " Z", class: "air-area" }, svg);
    el("path", { d: "M" + pts.join(" L"), class: "air-line" }, svg);

    // end dot + direct label for the latest value
    var last = days.length - 1;
    el("circle", { cx: x(last), cy: y(days[last].mean), r: 4, class: "air-dot" }, svg);
    el("text", { x: x(last) + 8, y: y(days[last].mean) + 4, class: "air-end" }, svg).textContent = days[last].mean.toFixed(1);

    // crosshair + tooltip (hidden until used)
    var cross = el("line", { y1: m.top, y2: m.top + h, class: "air-cross" }, svg);
    var hover = el("circle", { r: 4, class: "air-dot air-hover" }, svg);
    cross.style.display = hover.style.display = "none";

    var tip = document.createElement("div");
    tip.className = "air-tip";
    tip.hidden = true;
    var tv = document.createElement("strong");
    var td = document.createElement("span");
    tip.appendChild(tv);
    tip.appendChild(td);
    root.appendChild(tip);

    var current = -1;
    function show(i) {
      i = Math.max(0, Math.min(last, i));
      current = i;
      var cx = x(i), cy = y(days[i].mean);
      cross.setAttribute("x1", cx);
      cross.setAttribute("x2", cx);
      hover.setAttribute("cx", cx);
      hover.setAttribute("cy", cy);
      cross.style.display = hover.style.display = "";
      tv.textContent = days[i].mean.toFixed(1) + " µg/m³";
      td.textContent = shortDate(days[i].date);
      tip.hidden = false;
      // keep the tooltip inside the chart
      var tw = tip.offsetWidth;
      tip.style.left = Math.min(W - tw, Math.max(0, cx - tw / 2)) + "px";
      tip.style.top = Math.max(0, cy - 52) + "px";
      if (live) live.textContent = shortDate(days[i].date) + ": " + days[i].mean.toFixed(1) + " micrograms per cubic metre";
    }
    function hide() {
      cross.style.display = hover.style.display = "none";
      tip.hidden = true;
      current = -1;
    }
    // nearest day to the pointer, so readers aim at a date, not at a thin line
    function indexAt(clientX) {
      var r = svg.getBoundingClientRect();
      return Math.round(((clientX - r.left - m.left) / w) * last);
    }

    svg.addEventListener("pointermove", function (e) { show(indexAt(e.clientX)); });
    svg.addEventListener("pointerdown", function (e) { show(indexAt(e.clientX)); });
    svg.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") hide(); });

    // keyboard: the chart box is focusable; arrows move day by day
    var live = document.getElementById("air-live");
    root.onkeydown = function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        show(current < 0 ? last : current + (e.key === "ArrowRight" ? 1 : -1));
      } else if (e.key === "Home") { e.preventDefault(); show(0); }
      else if (e.key === "End") { e.preventDefault(); show(last); }
      else if (e.key === "Escape") hide();
    };
    root.onblur = hide;

    // a one-sentence summary for screen readers
    var lo = Math.min.apply(null, values), hi = max;
    root.setAttribute("aria-label",
      "Line chart of daily mean PM2.5 in Lilongwe from " + shortDate(days[0].date) + " to " + shortDate(days[last].date) +
      ". Values range from " + lo.toFixed(1) + " to " + hi.toFixed(1) + " micrograms per cubic metre; the latest is " +
      days[last].mean.toFixed(1) + ". The WHO 24-hour guideline is " + WHO_24H + ". Use the left and right arrow keys to read each day.");
  }
})();
