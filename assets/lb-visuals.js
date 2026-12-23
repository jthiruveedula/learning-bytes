/* Learning Bytes shared visual patterns (no dependencies). Usage: docs/lb-visuals.md
   Load in <head> with a plain <script src="lb-visuals.js"></script> so the lbv-js class
   is set before first paint and nothing shifts when components start. */
(function () {
  "use strict";
  document.documentElement.classList.add("lbv-js");

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function ctrl(root) {
    var c = root.querySelector(".lbv-ctrl");
    if (!c) { c = el("div", { "class": "lbv-ctrl" }); root.appendChild(c); }
    return c;
  }
  var uid = 0;

  /* 1 · Step-through diagram: [data-step] parts light up step by step,
     one caption per step from .lbv-steplist > li. */
  function steps(root) {
    var caps = root.querySelectorAll(".lbv-steplist > li");
    var parts = root.querySelectorAll("[data-step]");
    var n = caps.length, cur = 0;
    if (!n) return;
    var list = root.querySelector(".lbv-steplist");
    list.setAttribute("aria-live", "polite");
    var c = ctrl(root);
    var prev = el("button", { type: "button" }, "\u2190 Back");
    var next = el("button", { type: "button", "class": "lbv-primary" }, "Next step \u2192");
    var count = el("span", { "class": "lbv-count", "aria-hidden": "true" });
    c.append(prev, next, count);
    function show(i) {
      cur = Math.max(0, Math.min(n - 1, i));
      caps.forEach(function (li, k) { li.classList.toggle("lbv-now", k === cur); });
      parts.forEach(function (p) {
        var s = +p.getAttribute("data-step") - 1;
        p.classList.toggle("lbv-on", s <= cur);
        p.classList.toggle("lbv-now", s === cur);
      });
      var at = document.activeElement, first = cur === 0, last = cur === n - 1;
      // Move focus before disabling a control, or the keyboard user is dropped to the page.
      if (!first) prev.disabled = false;
      if (!last) next.disabled = false;
      if (at === prev && first) next.focus();
      if (at === next && last) prev.focus();
      prev.disabled = first;
      next.disabled = last;
      count.textContent = "Step " + (cur + 1) + " of " + n;
    }
    prev.addEventListener("click", function () { show(cur - 1); });
    next.addEventListener("click", function () { show(cur + 1); });
    root.addEventListener("keydown", function (e) {
      if (e.target.closest("input,select,textarea")) return;
      if (e.key === "ArrowRight") { show(cur + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { show(cur - 1); e.preventDefault(); }
      if (e.key === "Home") { show(0); e.preventDefault(); }
      if (e.key === "End") { show(n - 1); e.preventDefault(); }
    });
    show(0);
  }

  /* 2 · Predict, then reveal: radios + a reveal button; data-answer names the right value. */
  function predict(root) {
    var ans = root.getAttribute("data-answer");
    var radios = root.querySelectorAll("input[type=radio]");
    var name = "lbv-p" + (++uid);
    radios.forEach(function (r) { if (!r.name) r.name = name; });
    var answer = root.querySelector(".lbv-answer");
    if (answer) { answer.id = answer.id || name + "-a"; answer.setAttribute("tabindex", "-1"); }
    var c = ctrl(root);
    var btn = el("button", { type: "button", "class": "lbv-primary" }, "Lock in my guess");
    btn.disabled = true;
    var skip = el("button", { type: "button" }, "Just show me");
    c.append(btn, skip);
    radios.forEach(function (r) { r.addEventListener("change", function () { btn.disabled = false; }); });
    function reveal() {
      var picked = root.querySelector("input[type=radio]:checked");
      // Move focus first: the controls below are disabled or removed.
      root.classList.add("lbv-done");
      var to = answer || root;
      if (to === root) root.setAttribute("tabindex", "-1");
      to.focus({ preventScroll: true });
      radios.forEach(function (r) {
        var lab = r.closest("label");
        if (!lab) return;
        var right = r.value === ans;
        if (right) lab.classList.add("lbv-right");
        if (r === picked && !right) lab.classList.add("lbv-wrong");
        if (right || r === picked) {
          lab.appendChild(el("span", { "class": "lbv-tag" },
            right ? (r === picked ? "Your guess \u2713 right" : "Answer") : "Your guess"));
        }
        r.disabled = true;
      });
      c.remove();
    }
    btn.addEventListener("click", reveal);
    skip.addEventListener("click", reveal);
  }

  /* 3 · Before / after toggle: .lbv-panel[data-label] become tabs; panels share one grid
     cell so the box is as tall as the tallest panel and never jumps. */
  function compare(root) {
    var panels = root.querySelectorAll(".lbv-panel");
    if (panels.length < 2) return;
    var tabs = root.querySelector(".lbv-tabs");
    if (!tabs) { tabs = el("div", { "class": "lbv-tabs" }); root.insertBefore(tabs, root.firstChild); }
    tabs.setAttribute("role", "tablist");
    if (root.getAttribute("aria-label")) tabs.setAttribute("aria-label", root.getAttribute("aria-label"));
    var id = "lbv-c" + (++uid), btns = [];
    panels.forEach(function (p, i) {
      var b = el("button", { type: "button", role: "tab", id: id + "-t" + i, "aria-controls": id + "-p" + i },
        p.getAttribute("data-label") || "Option " + (i + 1));
      p.id = id + "-p" + i;
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", b.id);
      b.addEventListener("click", function () { pick(i, false); });
      b.addEventListener("keydown", function (e) {
        var k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key];
        if (k == null) return;
        e.preventDefault();
        pick((k + btns.length) % btns.length, true);
      });
      tabs.appendChild(b);
      btns.push(b);
    });
    function pick(i, focus) {
      btns.forEach(function (b, k) {
        var on = k === i;
        b.setAttribute("aria-selected", on);
        b.tabIndex = on ? 0 : -1;
        panels[k].classList.toggle("lbv-now", on);
        panels[k].setAttribute("aria-hidden", !on);
        if (on && focus) b.focus();
      });
    }
    pick(0, false);
  }

  /* 4 · Numbers at scale: bar width from data-v (linear, or log10 with data-scale="log").
     Items with an inline --w keep it. */
  function scale(root) {
    var items = [].slice.call(root.querySelectorAll("li[data-v]"));
    var log = root.getAttribute("data-scale") === "log";
    var vals = items.map(function (li) { return parseFloat(li.getAttribute("data-v")); });
    var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals.filter(function (v) { return v > 0; }));
    items.forEach(function (li, i) {
      if (li.style.getPropertyValue("--w")) return;
      var v = vals[i], w;
      if (!(v > 0)) w = 0;
      else if (log) {
        var lo = Math.log10(min) - 1, hi = Math.log10(max);
        w = hi === lo ? 100 : ((Math.log10(v) - lo) / (hi - lo)) * 100;
      } else w = (v / max) * 100;
      li.style.setProperty("--w", Math.max(1.5, w).toFixed(1) + "%");
    });
  }

  var KINDS = { steps: steps, predict: predict, compare: compare, scale: scale };
  function init(scope) {
    (scope || document).querySelectorAll("[data-lbv]").forEach(function (root) {
      if (root.lbvReady) return;
      var f = KINDS[root.getAttribute("data-lbv")];
      if (f) { root.lbvReady = true; f(root); }
    });
  }
  window.lbVisuals = { init: init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(); });
  else init();
})();
