/* Seat of Honor™ waitlist forms. Plain JS, no dependencies. */
(function () {
  "use strict";
  // Form delivery endpoint. Submissions are emailed to the Seat of Honor mailbox.
  var ENDPOINT = "https://formsubmit.co/ajax/ed25a36342b7a3408c08bcd563572da9";
  var MIN_FILL_MS = 2500; // a human takes longer than this; simple bot check
  var loadedAt = Date.now();

  var MESSAGES = {
    name: "Please enter your name.",
    email: "Please enter a valid email address.",
    zip: "Please enter a 5-digit ZIP code.",
    select: "Please choose an option.",
    text: "Please fill this in.",
    consent: "Please check the box so we can send you launch updates."
  };

  function fieldErrorId(el) {
    // ids look like d-name / d-name-err
    return el.id + "-err";
  }
  function setError(el, msg) {
    var box = document.getElementById(fieldErrorId(el));
    if (msg) {
      el.setAttribute("aria-invalid", "true");
      if (box) { box.textContent = msg; el.setAttribute("aria-describedby", ((el.getAttribute("data-desc") || "") + " " + box.id).trim()); }
    } else {
      el.removeAttribute("aria-invalid");
      if (box) { box.textContent = ""; }
      var d = el.getAttribute("data-desc");
      if (d) el.setAttribute("aria-describedby", d); else el.removeAttribute("aria-describedby");
    }
  }
  function validateField(el) {
    var v = (el.type === "checkbox") ? el.checked : el.value.trim();
    if (el.required && !v) {
      var m = el.type === "checkbox" ? MESSAGES.consent : el.tagName === "SELECT" ? MESSAGES.select : (el.type === "email" ? MESSAGES.email : el.name === "zip" ? MESSAGES.zip : el.name.indexOf("name") > -1 ? MESSAGES.name : MESSAGES.text);
      setError(el, m); return false;
    }
    if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError(el, MESSAGES.email); return false; }
    if (el.name === "zip" && v && !/^\d{5}$/.test(v)) { setError(el, MESSAGES.zip); return false; }
    setError(el, ""); return true;
  }

  function wire(form) {
    var fields = Array.prototype.slice.call(form.querySelectorAll("input, select, textarea")).filter(function (el) { return el.name !== "_honey"; });
    fields.forEach(function (el) {
      if (el.getAttribute("aria-describedby")) el.setAttribute("data-desc", el.getAttribute("aria-describedby"));
      el.addEventListener("blur", function () { if (el.required || el.value) validateField(el); });
      el.addEventListener("input", function () { if (el.getAttribute("aria-invalid")) validateField(el); });
      el.addEventListener("change", function () { if (el.getAttribute("aria-invalid")) validateField(el); });
    });
    var status = form.querySelector(".form-status");
    var button = form.querySelector("button[type=submit]");

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      status.className = "form-status"; status.textContent = "";
      var firstBad = null;
      fields.forEach(function (el) { if (!validateField(el) && !firstBad) firstBad = el; });
      if (firstBad) { firstBad.focus(); return; }

      var data = new FormData(form);
      // Spam protection: hidden honeypot must be empty, and the form must not be filled instantly.
      if ((data.get("_honey") || "") !== "" || Date.now() - loadedAt < MIN_FILL_MS) {
        showThanks(form, form.dataset.kind); return; // pretend success, drop silently
      }
      var kind = form.dataset.kind;
      var payload = {};
      fields.forEach(function (el) {
        if (el.type === "checkbox") payload[el.name] = el.checked ? "Yes, consented to launch updates" : "No";
        else payload[el.name] = el.value.trim().slice(0, 800);
      });
      payload._subject = "Seat of Honor waitlist: new " + kind + " sign-up";
      payload._template = "table";
      payload._captcha = "false";
      payload._honey = "";
      payload.signup_type = kind === "diner" ? "DINER" : "RESTAURANT";
      payload.submitted_at = new Date().toISOString();
      payload.source_page = location.hostname;

      button.disabled = true; var label = button.textContent; button.textContent = "Sending...";
      fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && String(res.j.success) !== "false") { showThanks(form, kind); }
          else throw new Error("send failed");
        })
        .catch(function () {
          button.disabled = false; button.textContent = label;
          status.className = "form-status bad";
          status.innerHTML = "Something went wrong, and we didn't get your details. Please try again, or email <a href=\"mailto:hello@seatofhonor.com\">hello@seatofhonor.com</a>.";
        });
    });
  }

  function showThanks(form, kind) {
    var wrap = document.createElement("div");
    wrap.className = "thanks"; wrap.setAttribute("role", "status"); wrap.setAttribute("tabindex", "-1");
    var h = kind === "diner" ? "You're on the list." : "Thank you. We'll be in touch.";
    var p = kind === "diner"
      ? "We'll email you as Seat of Honor™ gets ready to launch in the Charleston area."
      : "A member of our team will reach out about Founding Partner spots for Charleston-area restaurants.";
    wrap.innerHTML = '<img src="assets/img/seal-flat.png" alt="" width="84" height="82"><h4></h4><p></p>';
    wrap.querySelector("h4").textContent = h; wrap.querySelector("p").textContent = p;
    form.replaceWith(wrap); wrap.focus();
  }

  document.querySelectorAll("form.soh-form").forEach(wire);
})();
