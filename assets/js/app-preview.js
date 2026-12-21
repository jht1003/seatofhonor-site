/* Seat of Honor™ interactive app preview. Static demo UI only: no app code, no network calls, no stored data. */
(function () {
  "use strict";
  var root = document.getElementById("preview");
  if (!root) return;

  var RESTAURANTS = [
    { name: "Marshlight Supper Room", area: "South of Broad", cuisine: "Lowcountry dining", tables: "6" },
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

/* Preview feedback form. Same FlowForm AJAX pattern as assets/js/main.js (inline status, no redirect). */
(function () {
  "use strict";
  var form = document.getElementById("form-feedback");
  if (!form) return;
  var ENDPOINT = "https://flowform.to/hello@seatofhonor.com";
  var MIN_FILL_MS = 2500;
  var loadedAt = Date.now();
  var who = Array.prototype.slice.call(form.querySelectorAll('input[name="respondent_type"]'));
  var whoBox = form.querySelector(".fb-fieldset");
  var whoErr = document.getElementById("fb-who-err");
  var area = document.getElementById("fb-area");
  var idea = document.getElementById("fb-idea");
  var email = document.getElementById("fb-email");
  var status = form.querySelector(".form-status");
  var button = form.querySelector("button[type=submit]");

  function setErr(el, errEl, msg) {
    if (msg) { el.setAttribute("aria-invalid", "true"); errEl.textContent = msg; }
    else { el.removeAttribute("aria-invalid"); errEl.textContent = ""; }
  }
  function checkWho() {
    var ok = who.some(function (r) { return r.checked; });
    setErr(whoBox, whoErr, ok ? "" : "Please choose one.");
    return ok;
  }
  function checkArea() { var ok = !!area.value; setErr(area, document.getElementById("fb-area-err"), ok ? "" : "Please choose an option."); return ok; }
  function checkIdea() { var ok = !!idea.value.trim(); setErr(idea, document.getElementById("fb-idea-err"), ok ? "" : "Please share your idea or suggestion."); return ok; }
  function checkEmail() {
    var v = email.value.trim();
    var ok = !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    setErr(email, document.getElementById("fb-email-err"), ok ? "" : "Please enter a valid email address.");
    return ok;
  }
  who.forEach(function (r) { r.addEventListener("change", checkWho); });
  area.addEventListener("change", function () { if (area.getAttribute("aria-invalid")) checkArea(); });
  idea.addEventListener("input", function () { if (idea.getAttribute("aria-invalid")) checkIdea(); });
  email.addEventListener("input", function () { if (email.getAttribute("aria-invalid")) checkEmail(); });
  email.addEventListener("blur", function () { if (email.value) checkEmail(); });

  function showThanks() {
    var wrap = document.createElement("div");
    wrap.className = "thanks"; wrap.setAttribute("role", "status"); wrap.setAttribute("tabindex", "-1");
    wrap.innerHTML = '<img src="assets/img/seal-flat.png" alt="" width="84" height="82"><h4></h4><p></p>';
    wrap.querySelector("h4").textContent = "Thank you for your feedback.";
    wrap.querySelector("p").textContent = "We read every note as we build Seat of Honor™ for Charleston and Mount Pleasant.";
    form.replaceWith(wrap); wrap.focus();
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    status.className = "form-status"; status.textContent = "";
    var okWho = checkWho(), okArea = checkArea(), okIdea = checkIdea(), okEmail = checkEmail();
    if (!okWho) { who[0].focus(); return; }
    if (!okArea) { area.focus(); return; }
    if (!okIdea) { idea.focus(); return; }
    if (!okEmail) { email.focus(); return; }

    var honey = form.querySelector('input[name="_honey"]');
    if ((honey && honey.value !== "") || Date.now() - loadedAt < MIN_FILL_MS) { showThanks(); return; }

    var payload = {
      form_type: "preview_feedback",
      respondent_type: who.filter(function (r) { return r.checked; })[0].value,
      feedback_area: area.value,
      feedback: idea.value.trim().slice(0, 1000),
      email: email.value.trim().slice(0, 160),
      _subject: "Seat of Honor website preview feedback",
      _gotcha: "",
      submitted_at: new Date().toISOString(),
      source_page: location.hostname
    };
    button.disabled = true; var label = button.textContent; button.textContent = "Sending...";
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) { if (res.ok && String(res.j.success) !== "false") { showThanks(); } else throw new Error("send failed"); })
      .catch(function () {
        button.disabled = false; button.textContent = label;
        status.className = "form-status bad";
        status.innerHTML = "Something went wrong, and we didn't get your feedback. Please try again, or email <a href=\"mailto:hello@seatofhonor.com\">hello@seatofhonor.com</a>.";
      });
  });
})();
