/* Seat of Honor™ waitlist forms. Plain JS, no dependencies. */
(function () {
  "use strict";
  // Storage: Supabase RPC public.submit_site_waitlist (active Seat of Honor Supabase project). Personal details are
  // sent over HTTPS and stored AES-256 encrypted; the RPC returns only { ok, already_entered }.
  // The publishable key below is public by design (it can only call the submit RPC).
  var SUPABASE_URL = "https://ahqugtwkyocjlhogdrui.supabase.co";
  var SUPABASE_PUBLISHABLE_KEY = "sb_publishable_tzBRMDrxR-tTxKGORezRBQ_FlbAucF9";
  var ENDPOINT = SUPABASE_URL + "/rest/v1/rpc/submit_site_waitlist";
  var MIN_FILL_MS = 2500; // a human takes longer than this; simple bot check

  // Giveaway entry window: Tue, Jan 5, 2027, 9:00 AM ET (inclusive) to the end of
  // Mon, Jan 18, 2027, 11:59 PM ET (exclusive of Tue, Jan 19, 2027, 12:00 AM ET).
  // January is Eastern Standard Time (UTC-5). The server enforces the same window.
  var GIVEAWAY_OPEN_MS = Date.parse("2027-01-05T09:00:00-05:00");
  var GIVEAWAY_CLOSE_MS = Date.parse("2027-01-19T00:00:00-05:00");

  // Census 2020 Tri-County (Charleston, Berkeley, Dorchester) ZIP allowlist, 61 ZIPs,
  // including border and PO Box ZIPs. The server checks the same list.
  var TRI_COUNTY_ZIPS = ["29018", "29059", "29401", "29402", "29403", "29404", "29405", "29406", "29407", "29409", "29410", "29412", "29413", "29414", "29415", "29416", "29417", "29418", "29419", "29420", "29422", "29423", "29424", "29425", "29426", "29429", "29431", "29432", "29434", "29436", "29437", "29438", "29439", "29445", "29448", "29449", "29450", "29451", "29453", "29455", "29456", "29457", "29458", "29461", "29464", "29465", "29466", "29468", "29469", "29470", "29471", "29472", "29477", "29479", "29482", "29483", "29484", "29485", "29486", "29487", "29492"];

  function giveawayWindowState(nowMs) {
    if (nowMs < GIVEAWAY_OPEN_MS) return "before";
    if (nowMs >= GIVEAWAY_CLOSE_MS) return "after";
    return "open";
  }
  // Today's date in Eastern Time as [year, month, day].
  function etDateParts(nowMs) {
    var parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(nowMs));
    var o = {};
    parts.forEach(function (p) { o[p.type] = p.value; });
    return [Number(o.year), Number(o.month), Number(o.day)];
  }
  // Strict YYYY-MM-DD parse; returns [y, m, d] or null.
  function parseIsoDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || "").trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
    return [y, mo, d];
  }
  // 21 or older on the ET date of submission. A Feb 29 birthday counts as reached on Mar 1
  // in non-leap years (same as the server's age() check), so nobody is accepted a day early.
  function is21PlusOnEtDate(dob, nowMs) {
    var b = parseIsoDate(dob);
    if (!b) return false;
    var t = etDateParts(nowMs);
    if (b[0] < 1900) return false;
    if (b[0] > t[0] || (b[0] === t[0] && (b[1] > t[1] || (b[1] === t[1] && b[2] > t[2])))) return false;
    var age = t[0] - b[0];
    if (t[1] < b[1] || (t[1] === b[1] && t[2] < b[2])) age--;
    return age >= 21;
  }
  var loadedAt = Date.now();

  var MESSAGES = {
    name: "Please enter your name.",
    email: "Please enter a valid email address.",
    zip: "Please enter a 5-digit ZIP code.",
    select: "Please choose an option.",
    text: "Please fill this in.",
    consent: "Please check the box so we can send you launch updates.",
    eligibility: "Please confirm that you are 21 or older and a resident of Charleston, Berkeley, or Dorchester County, SC.",
    dob: "Please enter your date of birth.",
    zipArea: "Please enter a residential ZIP code in the promotion area. See the Official Rules.",
    notAccepted: "We couldn't accept this entry. Please see the Official Rules."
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
      var m = el.type === "checkbox" ? (el.name === "eligibility_confirmed" ? MESSAGES.eligibility : MESSAGES.consent) : el.tagName === "SELECT" ? MESSAGES.select : (el.type === "email" ? MESSAGES.email : el.name === "zip" ? MESSAGES.zip : el.name === "dob" ? MESSAGES.dob : el.name.indexOf("name") > -1 ? MESSAGES.name : MESSAGES.text);
      setError(el, m); return false;
    }
    if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError(el, MESSAGES.email); return false; }
    if (el.name === "zip" && v && !/^\d{5}$/.test(v)) { setError(el, MESSAGES.zip); return false; }
    var isGiveaway = el.form && el.form.dataset.kind === "giveaway";
    if (isGiveaway && el.name === "zip" && v && TRI_COUNTY_ZIPS.indexOf(v) === -1) { setError(el, MESSAGES.zipArea); return false; }
    if (isGiveaway && el.name === "dob" && v) {
      if (!parseIsoDate(v)) { setError(el, MESSAGES.dob); return false; }
      if (!is21PlusOnEtDate(v, Date.now())) { setError(el, MESSAGES.notAccepted); return false; }
    }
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
      if (kind === "giveaway" && giveawayWindowState(Date.now()) !== "open") {
        applyGiveawayGate();
        return;
      }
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
        // The date of birth goes only in p_dob, where the server checks it and discards it.
        if (el.name === "dob") return;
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
      if (kind === "giveaway") body.p_dob = String(data.get("dob") || "").trim();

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
          } else {
            handleGiveawayOrGenericError(res, kind, button, label, status);
          }
        })
        .catch(function () {
          showFormError(button, label, status, null);
        });
    });
  }

  function handleGiveawayOrGenericError(res, kind, button, label, status) {
    var serverMsg = res.j && typeof res.j.message === "string" ? res.j.message : "";
    if (kind === "giveaway" && serverMsg) {
      if (serverMsg.indexOf("giveaway_not_open") > -1 || serverMsg.indexOf("giveaway_closed") > -1) {
        applyGiveawayGate();
        // If this browser's clock disagrees with the server, the form may still be visible: say why.
        var gf = document.getElementById("form-giveaway");
        if (gf && !gf.hidden) showFormError(button, label, status, serverMsg.indexOf("giveaway_closed") > -1 ? "The giveaway is closed. Entries closed Mon, Jan 18, 2027 at 11:59 PM ET." : "The giveaway isn't open yet. Entries open Tue, Jan 5, 2027 at 9:00 AM ET.");
        return;
      }
      if (serverMsg.indexOf("entry_not_accepted") > -1) { showFormError(button, label, status, MESSAGES.notAccepted); return; }
      if (serverMsg.indexOf("zip_not_in_promotion_area") > -1) { showFormError(button, label, status, MESSAGES.zipArea); return; }
      if (serverMsg.indexOf("dob_required") > -1) { showFormError(button, label, status, MESSAGES.dob); return; }
    }
    showFormError(button, label, status, null);
  }

  function showFormError(button, label, status, msg) {
    button.disabled = false; button.textContent = label;
    status.className = "form-status bad";
    if (msg) status.textContent = msg;
    else status.innerHTML = "Something went wrong, and we didn't get your details. Please try again, or email <a href=\"mailto:hello@seatofhonor.com\">hello@seatofhonor.com</a>.";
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

  // Show the giveaway form only during the entry window; otherwise show a clear notice.
  var gateTimer = null;
  function applyGiveawayGate() {
    var form = document.getElementById("form-giveaway");
    if (!form) return;
    var gate = document.getElementById("giveaway-gate");
    var state = giveawayWindowState(Date.now());
    if (state === "open") {
      form.hidden = false;
      if (gate) { gate.hidden = true; gate.innerHTML = ""; }
    } else {
      form.hidden = true;
      if (gate) {
        gate.hidden = false;
        gate.innerHTML = "";
        var h = document.createElement("h4");
        var p = document.createElement("p");
        if (state === "before") {
          h.textContent = "The giveaway opens Tue, Jan 5, 2027 at 9:00 AM ET.";
          p.innerHTML = 'Entries open then and close Mon, Jan 18, 2027 at 11:59 PM ET. In the meantime, you can <a href="/#join">join the Seat of Honor™ diner waitlist</a>.';
        } else {
          h.textContent = "The giveaway is closed.";
          p.innerHTML = 'Entries closed Mon, Jan 18, 2027 at 11:59 PM ET. Thank you for your interest. You can still <a href="/#join">join the Seat of Honor™ diner waitlist</a>.';
        }
        gate.appendChild(h); gate.appendChild(p);
      }
    }
    // Re-check at the next boundary so a page left open updates on its own.
    if (gateTimer) clearTimeout(gateTimer);
    var next = state === "before" ? GIVEAWAY_OPEN_MS : state === "open" ? GIVEAWAY_CLOSE_MS : null;
    if (next !== null) gateTimer = setTimeout(applyGiveawayGate, Math.min(Math.max(next - Date.now() + 500, 1000), 2147483647));
  }
  applyGiveawayGate();

  document.querySelectorAll("form.soh-form").forEach(wire);

})();
