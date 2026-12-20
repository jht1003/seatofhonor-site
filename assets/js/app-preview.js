/* Seat of Honor™ interactive app preview. Static demo UI only: no app code, no network calls, no stored data. */
(function () {
  "use strict";
  var root = document.getElementById("preview");
  if (!root) return;

  var RESTAURANTS = [
    { name: "The Palmetto Room", area: "South of Broad", cuisine: "Lowcountry dining", tables: "6" },
    { name: "Battery Oyster Co.", area: "King Street", cuisine: "Oyster bar & seafood", tables: "4" },
    { name: "Shem Creek Table", area: "Mount Pleasant", cuisine: "Waterfront dining", tables: "7" }
  ];
  var state = { step: 0, rest: 0, day: "Fri, Mar 12", time: "7:15 PM" };

  var panels = Array.prototype.slice.call(root.querySelectorAll(".pv-panel"));
  var tabs = Array.prototype.slice.call(root.querySelectorAll(".pv-step"));
  var prevBtn = root.querySelector("[data-pv-prev]");
  var nextBtn = root.querySelector("[data-pv-next]");
  var count = root.querySelector(".pv-count");
  var live = root.querySelector(".pv-live");
  var names = ["Explore the map", "Pick a time and directions", "Confirmed and recognized", "Join the early Charleston beta"];

  function fill(sel, value) {
    root.querySelectorAll(sel).forEach(function (el) { el.textContent = value; });
  }

  function render() {
    var r = RESTAURANTS[state.rest];
    panels.forEach(function (p, i) { p.hidden = i !== state.step; });
    tabs.forEach(function (t, i) {
      t.setAttribute("aria-selected", i === state.step ? "true" : "false");
      t.setAttribute("tabindex", i === state.step ? "0" : "-1");
    });
    root.querySelectorAll(".pv-pin").forEach(function (pin) {
      pin.setAttribute("aria-pressed", Number(pin.getAttribute("data-rest")) === state.rest ? "true" : "false");
    });
    root.querySelectorAll(".pv-day").forEach(function (d) {
      d.setAttribute("aria-pressed", d.getAttribute("data-day") === state.day ? "true" : "false");
    });
    fill("[data-f=name]", r.name);
    fill("[data-f=area]", r.area);
    fill("[data-f=cuisine]", r.cuisine);
    fill("[data-f=tables]", r.tables + " tables tonight");
    fill("[data-f=day]", state.day);
    fill("[data-f=time]", state.time);
    prevBtn.disabled = state.step === 0;
    nextBtn.disabled = state.step === panels.length - 1;
    count.textContent = "Step " + (state.step + 1) + " of " + panels.length;
  }

  function go(step, announce) {
    state.step = Math.max(0, Math.min(panels.length - 1, step));
    render();
    if (announce !== false && live) live.textContent = "Step " + (state.step + 1) + ": " + names[state.step] + ". " + RESTAURANTS[state.rest].name + ".";
  }

  // In-phone taps
  root.querySelectorAll(".pv-pin").forEach(function (pin) {
    pin.addEventListener("click", function () {
      state.rest = Number(pin.getAttribute("data-rest"));
      render();
      if (live) live.textContent = RESTAURANTS[state.rest].name + " selected.";
    });
  });
  root.querySelectorAll(".pv-day").forEach(function (d) {
    d.addEventListener("click", function () { state.day = d.getAttribute("data-day"); render(); });
  });
  root.querySelectorAll(".pv-slot").forEach(function (s) {
    s.addEventListener("click", function () { state.time = s.getAttribute("data-time"); go(2); });
  });
  root.querySelectorAll("[data-pv-go]").forEach(function (b) {
    b.addEventListener("click", function () {
      var target = Number(b.getAttribute("data-pv-go"));
      if (b.hasAttribute("data-pv-reset")) { state.rest = 0; state.day = "Fri, Mar 12"; state.time = "7:15 PM"; }
      go(target);
    });
  });
  var dirNote = root.querySelector(".pv-dir-note");
  root.querySelectorAll(".pv-dir").forEach(function (b) {
    b.addEventListener("click", function () {
      dirNote.textContent = b.textContent.trim() + ": one-tap directions open in the app. This is a preview.";
    });
  });

  // Outside controls
  prevBtn.addEventListener("click", function () { go(state.step - 1); });
  nextBtn.addEventListener("click", function () { go(state.step + 1); });
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { go(i); });
    t.addEventListener("keydown", function (e) {
      var n = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") n = 0;
      if (e.key === "End") n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); go(n); tabs[n].focus(); }
    });
  });

  // Closing CTA: scroll to diner form and focus first input
  var join = root.querySelector("[data-pv-join]");
  if (join) join.addEventListener("click", function (e) {
    e.preventDefault();
    var target = document.getElementById("diners");
    if (target) target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    var input = document.getElementById("d-name");
    if (input) setTimeout(function () { input.focus({ preventScroll: true }); }, 700);
    if (history.replaceState) history.replaceState(null, "", "#diners");
  });

  render();
})();
