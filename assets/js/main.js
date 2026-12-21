/* Seat of Honor™ waitlist forms. Plain JS, no dependencies. */
(function () {
  "use strict";
  // Storage: Supabase RPC public.submit_site_waitlist (staging project). Personal details are
  // sent over HTTPS and stored AES-256 encrypted; the RPC returns only { ok, already_entered }.
  // The publishable key below is public by design (it can only call the submit RPC).
  var SUPABASE_URL = "https://ahqugtwkyocjlhogdrui.supabase.co";
  var SUPABASE_PUBLISHABLE_KEY = "sb_publishable_tzBRMDrxR-tTxKGORezRBQ_FlbAucF9";
  var ENDPOINT = SUPABASE_URL + "/rest/v1/rpc/submit_site_waitlist";
  var MIN_FILL_MS = 2500; // a human takes longer than this; simple bot check
  var loadedAt = Date.now();

  var MESSAGES = {
    name: "Please enter your name.",
    email: "Please enter a valid email address.",
    zip: "Please enter a 5-digit ZIP code.",
    select: "Please choose an option.",
    text: "Please fill this in.",
    consent: "Please check the box so we can send you launch updates.",
    eligibility: "Please confirm that you are 21 or older and a resident of Charleston, Berkeley, or Dorchester County, SC."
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
      var m = el.type === "checkbox" ? (el.name === "eligibility_confirmed" ? MESSAGES.eligibility : MESSAGES.consent) : el.tagName === "SELECT" ? MESSAGES.select : (el.type === "email" ? MESSAGES.email : el.name === "zip" ? MESSAGES.zip : el.name.indexOf("name") > -1 ? MESSAGES.name : MESSAGES.text);
      setError(el, m); return false;
    }
    if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError(el, MESSAGES.email); return false; }
    if (el.name === "zip" && v && !/^\d{5}$/.test(v)) { setError(el, MESSAGES.zip); return false; }
    setError(el, ""); return true;
  }

  // Attribution: remember the UTM tags and external referrer from the first page of this
  // browser session (sessionStorage), so a sign-up still records them after the visitor
  // moves between pages (e.g., the privacy policy) or the query string is dropped.
  var ATTR_KEY = "soh_attribution";
  var UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var ATTR_FIELDS = UTM_FIELDS.concat(["referrer"]);
  function clipAttr(v) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 300); }
  function loadAttr() {
    try { var o = JSON.parse(sessionStorage.getItem(ATTR_KEY) || "null"); return (o && typeof o === "object") ? o : null; } catch (e) { return null; }
  }
  function saveAttr(o) { try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(o)); } catch (e) { /* storage blocked: fall back to this page only */ } }
  function externalReferrer() {
    var ref = document.referrer || "";
    if (!ref) return "";
    try { if (new URL(ref).hostname === location.hostname) return ""; } catch (e) { return ""; }
    return clipAttr(ref);
  }
  function captureAttribution() {
    var stored = loadAttr();
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { params = { get: function () { return null; } }; }
    var fromUrl = {}, hasUtm = false;
    UTM_FIELDS.forEach(function (k) { var v = clipAttr(params.get(k)); fromUrl[k] = v; if (v) hasUtm = true; });
    var ref = externalReferrer();
    var attr;
    if (hasUtm) {
      // A tagged link starts a new attribution for this session.
      attr = fromUrl;
      attr.referrer = ref || (stored && stored.referrer) || "";
    } else if (stored) {
      attr = stored;
      if (!attr.referrer && ref) attr.referrer = ref;
    } else {
      attr = fromUrl;
      attr.referrer = ref;
    }
    ATTR_FIELDS.forEach(function (k) { attr[k] = clipAttr(attr[k]); });
    saveAttr(attr);
    return attr;
  }
  function fillAttribution(form, attr) {
    ATTR_FIELDS.forEach(function (k) {
      var el = form.querySelector('input[type=hidden][name="' + k + '"]');
      if (el) el.value = attr[k] || "";
    });
  }
  var attribution = captureAttribution();
  document.querySelectorAll("form.soh-form").forEach(function (form) { fillAttribution(form, attribution); });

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

      attribution = captureAttribution(); fillAttribution(form, attribution);
      var data = new FormData(form);
      // Spam protection: hidden honeypot must be empty, and the form must not be filled instantly.
      if ((data.get("_honey") || "") !== "" || Date.now() - loadedAt < MIN_FILL_MS) {
        showThanks(form, form.dataset.kind); return; // pretend success, drop silently
      }
      var kind = form.dataset.kind;
      var signupType = kind === "diner" ? "DINER" : kind === "giveaway" ? "DINER_GIVEAWAY" : "RESTAURANT";
      var details = {};
      var eligible = false, marketing = false, email = "";
      fields.forEach(function (el) {
        if (el.type === "checkbox") {
          if (el.name === "eligibility_confirmed") eligible = el.checked;
          else if (el.name === "consent") marketing = el.checked;
          return;
        }
        var v = el.value.trim().slice(0, 800);
        if (el.name === "email") email = v;
        if (v !== "" || el.type !== "hidden") details[el.name] = v;
      });
      var body = {
        p_signup_type: signupType,
        p_email: email,
        p_payload: details,
        p_eligibility_confirmed: eligible,
        p_marketing_consent: marketing,
        p_source_page: location.hostname + location.pathname,
        p_website: ""
      };

      button.disabled = true; var label = button.textContent; button.textContent = "Sending...";
      fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "apikey": SUPABASE_PUBLISHABLE_KEY,
          "Authorization": "Bearer " + SUPABASE_PUBLISHABLE_KEY
        },
        body: JSON.stringify(body)
      })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && res.j && res.j.ok === true) {
            if (res.j.already_entered === true) { showThanks(form, kind, true); return; }
            // Meta Pixel "Lead" conversion: only after a real, successful, new sign-up of a diner
            // waitlist sign-up (homepage diner form or /giveaway). No-op if the Pixel ID is unset.
            // Spam-filtered (honeypot / too-fast) submissions and repeat entries never reach this point.
            if (kind === "diner" || kind === "giveaway") {
              try { if (typeof window.sohMetaLead === "function") window.sohMetaLead({ content_name: kind === "giveaway" ? "giveaway_entry" : "diner_waitlist" }); } catch (e) {}
            }
            showThanks(form, kind, false);
          }
          else throw new Error("send failed");
        })
        .catch(function () {
          button.disabled = false; button.textContent = label;
          status.className = "form-status bad";
          status.innerHTML = "Something went wrong, and we didn't get your details. Please try again, or email <a href=\"mailto:hello@seatofhonor.com\">hello@seatofhonor.com</a>.";
        });
    });
  }

  function showThanks(form, kind, already) {
    var wrap = document.createElement("div");
    wrap.className = "thanks"; wrap.setAttribute("role", "status"); wrap.setAttribute("tabindex", "-1");
    var h, p;
    if (already) {
      h = kind === "giveaway" ? "You're already entered." : kind === "diner" ? "You're already on the list." : "We already have your restaurant's details.";
      p = kind === "giveaway"
        ? "This email address already has a giveaway entry, and the limit is one entry per person and email address. Your original entry still counts."
        : kind === "diner"
        ? "This email address is already on the Seat of Honor™ diner waitlist. We'll email you as we get ready to launch in the Charleston area."
        : "This email address already signed up for the restaurant waitlist. A member of our team will reach out about Founding Partner spots.";
    } else {
      h = kind === "giveaway" ? "You're entered." : kind === "diner" ? "You're on the list." : "Thank you. We'll be in touch.";
      p = kind === "giveaway"
        ? "You're on the Seat of Honor™ diner waitlist, and your giveaway entry is recorded. We'll email you as we get ready to launch in the Charleston area."
        : kind === "diner"
        ? "We'll email you as Seat of Honor™ gets ready to launch in the Charleston area."
        : "A member of our team will reach out about Founding Partner spots for Charleston-area restaurants.";
    }
    // Root-relative so the seal also loads on directory URLs such as /giveaway/.
    wrap.innerHTML = '<img src="/assets/img/seal-flat.png" alt="" width="84" height="82"><h4></h4><p></p>';
    wrap.querySelector("h4").textContent = h; wrap.querySelector("p").textContent = p;
    form.replaceWith(wrap); wrap.focus();
  }

  document.querySelectorAll("form.soh-form").forEach(wire);
})();
