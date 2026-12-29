// Lilongwe PM2.5 chart. Reads data/air.json (written daily by the Go program
// in tools/airquality) and draws a small SVG line chart by hand: no library.
//
// How it works, in short:
//   1. fetch() downloads the JSON. If that fails, we show a plain message.
//   2. scale functions turn a date into an x pixel and a value into a y pixel.
//   3. we build SVG elements (gridlines, line, area, guideline) with those pixels.
//   4. a crosshair follows the mouse, a finger or the arrow keys and shows the value.
//   5. the same numbers go into a table, so nothing depends on hovering.

(function () {
  "use strict";

  var root = document.getElementById("air-chart");
  if (!root) return;
  var msg = document.getElementById("air-msg");
  var table = document.getElementById("air-table");
  var updated = document.getElementById("air-updated");
  var live = document.getElementById("air-live");

  var WHO_24H = 15;   // WHO 2021 guideline for 24-hour mean PM2.5, µg/m³
  var STALE_DAYS = 3; // warn if the data has not been refreshed for this long
  var DAY_MS = 864e5;
  var SVG = "http://www.w3.org/2000/svg";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var UNAVAILABLE = "Air quality data is not available right now. Please check back later.";

  function fail(text) {
    root.hidden = true; // the message sits outside the chart box, so screen readers hear it
    if (table) table.querySelector("tbody").textContent = "";
    msg.textContent = text;
    msg.hidden = false;
  }

  // "2026-12-05" -> "5 Dec"
  function shortDate(iso) {
    var p = iso.split("-");
    return Number(p[2]) + " " + MONTHS[Number(p[1]) - 1];
  }
  // "2026-12-05" -> milliseconds, at midnight UTC (time zones don't matter for whole days)
  function dayTime(iso) { return Date.parse(iso + "T00:00:00Z"); }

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
      // keep only well-formed days, oldest first
      var days = ((data && data.days) || []).filter(function (d) {
        return d && typeof d.mean === "number" && isFinite(d.mean) && /^\d{4}-\d{2}-\d{2}$/.test(d.date);
      }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      if (days.length < 2) return fail(UNAVAILABLE);

      msg.hidden = true;
      root.hidden = false;
      root.setAttribute("role", "img");
      root.tabIndex = 0;
      fillTable(days);
      showUpdated(data.generated_at);
      var chart = draw(days);

      // redraw only when the width really changes; mobile browsers fire
      // "resize" when the address bar slides, which should not reset anything
      var lastWidth = root.clientWidth, t;
      window.addEventListener("resize", function () {
        clearTimeout(t);
        t = setTimeout(function () {
          if (root.clientWidth === lastWidth) return;
          lastWidth = root.clientWidth;
          var keep = chart.current();
          chart = draw(days);
          if (keep >= 0) chart.show(keep, false);
        }, 150);
      });
    })
    .catch(function () { fail(UNAVAILABLE); });

  function showUpdated(iso) {
    if (!updated || !iso) return;
    var when = new Date(iso);
    if (isNaN(when)) return;
    var ageDays = (Date.now() - when.getTime()) / DAY_MS;
    updated.textContent = "Updated " + when.getUTCDate() + " " + MONTHS[when.getUTCMonth()] + " " + when.getUTCFullYear() + "." +
      (ageDays > STALE_DAYS ? " This data is more than " + STALE_DAYS + " days old." : "");
  }

  function fillTable(days) {
    if (!table) return;
    var body = table.querySelector("tbody");
    body.textContent = "";
    days.slice().reverse().forEach(function (d) {
      var tr = document.createElement("tr");
      var th = document.createElement("th");
      var td = document.createElement("td");
      th.scope = "row"; // the date names the row, so each value is read with its date
      th.textContent = shortDate(d.date) + " " + d.date.slice(0, 4);
      td.textContent = d.mean.toFixed(1);
      tr.appendChild(th);
      tr.appendChild(td);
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
    var last = days.length - 1;

    var values = days.map(function (d) { return d.mean; });
    var max = Math.max.apply(null, values);
    var step = max > 40 ? 10 : 5;
    var yMax = Math.max(WHO_24H + step, Math.ceil(max / step) * step); // always show the guideline

    // scales: data -> pixels. x uses the real date, so a missing day leaves a gap.
    var t0 = dayTime(days[0].date), span = dayTime(days[last].date) - t0 || DAY_MS;
    function x(i) { return m.left + ((dayTime(days[i].date) - t0) / span) * w; }
    function y(v) { return m.top + h - (v / yMax) * h; }

    var svg = el("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, "aria-hidden": "true", focusable: "false" }, root);

    // horizontal gridlines + y-axis ticks
    for (var v = 0; v <= yMax; v += step) {
      el("line", { x1: m.left, x2: m.left + w, y1: y(v), y2: y(v), class: "air-grid" }, svg);
      el("text", { x: m.left - 8, y: y(v) + 4, class: "air-axis", "text-anchor": "end" }, svg).textContent = v;
    }

    // x-axis labels: first and last day, plus the middle one when there is room
    var ticks = days.length > 2 ? [0, Math.floor(last / 2), last] : [0, last];
    ticks.forEach(function (i) {
      el("text", {
        x: x(i), y: H - 6, class: "air-axis",
        "text-anchor": i === 0 ? "start" : i === last ? "end" : "middle"
      }, svg).textContent = shortDate(days[i].date);
    });

    // split the days into runs of consecutive dates, so gaps are not bridged
    var runs = [[0]];
    for (var i = 1; i <= last; i++) {
      if (dayTime(days[i].date) - dayTime(days[i - 1].date) > DAY_MS) runs.push([]);
      runs[runs.length - 1].push(i);
    }

    // WHO guideline: dashed reference line, named and numbered at its end
    el("line", { x1: m.left, x2: m.left + w, y1: y(WHO_24H), y2: y(WHO_24H), class: "air-ref" }, svg);

    // area wash + 2px line, one piece per run
    runs.forEach(function (run) {
      var pts = run.map(function (j) { return x(j).toFixed(1) + "," + y(days[j].mean).toFixed(1); });
      var a = run[0], b = run[run.length - 1];
      el("path", { d: "M" + x(a) + "," + y(0) + " L" + pts.join(" L") + " L" + x(b) + "," + y(0) + " Z", class: "air-area" }, svg);
      el("path", { d: "M" + pts.join(" L"), class: "air-line" }, svg);
    });

    // end dot + direct label for the latest value; nudge labels apart if they would collide
    var yEnd = y(days[last].mean), yRef = y(WHO_24H);
    var endLabelY = yEnd + 4, refLabelY = yRef + 4;
    if (Math.abs(yEnd - yRef) < 14) {
      if (yEnd >= yRef) { endLabelY = yRef + 18; } else { endLabelY = yRef - 10; }
    }
    el("circle", { cx: x(last), cy: yEnd, r: 4, class: "air-dot" }, svg);
    el("text", { x: x(last) + 8, y: endLabelY, class: "air-end" }, svg).textContent = days[last].mean.toFixed(1);
    el("text", { x: m.left + w + 8, y: refLabelY, class: "air-axis" }, svg).textContent = "WHO " + WHO_24H;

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
    // announce=true only for keyboard moves, so mouse movement doesn't flood screen readers
    function show(i, announce) {
      i = Math.max(0, Math.min(last, i));
      if (i === current && !tip.hidden) return;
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
      // keep the tooltip inside the chart: above the point, or below it near the top
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.min(W - tw, Math.max(0, cx - tw / 2)) + "px";
      tip.style.top = (cy - th - 12 < 0 ? cy + 12 : cy - th - 12) + "px";
      if (announce && live) live.textContent = shortDate(days[i].date) + ": " + days[i].mean.toFixed(1) + " micrograms per cubic metre";
    }
    function hide() {
      cross.style.display = hover.style.display = "none";
      tip.hidden = true;
      current = -1;
    }
    // nearest day to the pointer, so readers aim at a date, not at a thin line
    function indexAt(clientX) {
      var px = clientX - svg.getBoundingClientRect().left, best = 0;
      for (var k = 1; k <= last; k++) if (Math.abs(x(k) - px) < Math.abs(x(best) - px)) best = k;
      return best;
    }

    svg.addEventListener("pointermove", function (e) { show(indexAt(e.clientX), false); });
    svg.addEventListener("pointerdown", function (e) { show(indexAt(e.clientX), false); });
    svg.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") hide(); });

    // keyboard: the chart box is focusable; arrows move day by day.
    // Assigning onkeydown (instead of addEventListener) replaces the old
    // handler on every redraw, so handlers never pile up.
    root.onkeydown = function (e) {
      var k = e.key;
      if (k === "ArrowRight" || k === "ArrowLeft") {
        e.preventDefault();
        show(current < 0 ? last : current + (k === "ArrowRight" ? 1 : -1), true);
      } else if (k === "Home") { e.preventDefault(); show(0, true); }
      else if (k === "End") { e.preventDefault(); show(last, true); }
      else if (k === "Escape") hide();
    };
    root.onblur = hide;

    // a one-sentence summary for screen readers; the table has every value
    var lo = Math.min.apply(null, values);
    root.setAttribute("aria-label",
      "Line chart of daily mean PM2.5 in Lilongwe from " + shortDate(days[0].date) + " to " + shortDate(days[last].date) +
      ". Values range from " + lo.toFixed(1) + " to " + max.toFixed(1) + " micrograms per cubic metre; the latest is " +
      days[last].mean.toFixed(1) + ". The WHO 24-hour guideline is " + WHO_24H + ". Every value is in the table below.");

    return { show: show, current: function () { return current; } };
  }
})();
