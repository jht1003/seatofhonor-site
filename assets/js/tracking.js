/* Seat of Honor™ Umami conversion and campaign tracking. Plain JS, no dependencies, no cookies.
 *
 * Uses the Umami Cloud script already loaded on every page (window.umami.track). It never
 * changes form behavior: it only watches form results after the fact, and every tracking
 * call is wrapped so a failure can never block or delay a submission.
 *
 * Events (no personal information is ever included):
 *   waitlist_signup  - after a successful NEW diner or restaurant waitlist sign-up
 *   giveaway_entry   - after a successful NEW giveaway entry
 *   form_error       - failed submit (server or network), form name + generic error type
 *   cta_click        - main call-to-action buttons/links
 *   outbound_click   - links to other websites (destination hostname only)
 *
 * Campaign attribution: first-touch UTM tags (and whether the landing link carried an
 * fbclid) are kept in first-party localStorage, with sessionStorage as a fallback.
 */
(function () {
  "use strict";

  var ATTR_KEY = "soh_first_touch";
  var UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var EVENT_UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
  var SUPABASE_RPC = "/rest/v1/rpc/submit_site_waitlist";

  function clean(v) {
    v = String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 100);
    // Never keep anything that looks like an email address or a long digit string (phone numbers).
    if (v.indexOf("@") > -1 || /\d{7,}/.test(v.replace(/[\s().+-]/g, ""))) return "";
    return v;
  }

  function readStore(store) {
    try { var o = JSON.parse(store.getItem(ATTR_KEY) || "null"); return (o && typeof o === "object") ? o : null; } catch (e) { return null; }
  }
  function writeStore(store, o) { try { store.setItem(ATTR_KEY, JSON.stringify(o)); } catch (e) { /* storage blocked */ } }

  function loadFirstTouch() {
    var o = null;
    try { o = readStore(window.localStorage); } catch (e) {}
    if (!o) { try { o = readStore(window.sessionStorage); } catch (e) {} }
    return o;
  }
  function saveFirstTouch(o) {
    try { writeStore(window.localStorage, o); } catch (e) {}
    try { writeStore(window.sessionStorage, o); } catch (e) {}
  }

  // First touch: record the campaign on the first visit. A later tagged visit only
  // replaces it if the first visit had no campaign tags at all.
  function captureFirstTouch() {
    var stored = loadFirstTouch();
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { params = null; }
    var current = {}, hasUtm = false;
    UTM_FIELDS.forEach(function (k) {
      var v = params ? clean(params.get(k)) : "";
      current[k] = v;
      if (v) hasUtm = true;
    });
    current.fbclid = !!(params && params.get("fbclid"));
    current.landing_page = location.pathname;

    var storedHasUtm = !!(stored && UTM_FIELDS.some(function (k) { return !!stored[k]; }));
    var result;
    if (stored && (storedHasUtm || !hasUtm)) {
      result = stored;
      if (current.fbclid && !result.fbclid) result.fbclid = true;
    } else {
      result = current;
      if (stored && stored.fbclid) result.fbclid = true;
      if (stored && stored.landing_page) result.landing_page = stored.landing_page;
    }
    UTM_FIELDS.forEach(function (k) { result[k] = clean(result[k]); });
    result.fbclid = result.fbclid === true;
    saveFirstTouch(result);
    return result;
  }

  var firstTouch = captureFirstTouch();

  function attributionProps() {
    var props = {};
    EVENT_UTM_FIELDS.forEach(function (k) { if (firstTouch[k]) props[k] = firstTouch[k]; });
    if (firstTouch.fbclid) props.fbclid = "yes";
    return props;
  }

  // ---- Sending to Umami (queued until the deferred Umami script is ready) ----
  var queue = [];
  function umamiReady() { return !!(window.umami && typeof window.umami.track === "function"); }
  function send(name, data) {
    try { window.umami.track(name, data); } catch (e) { /* never block the page */ }
  }
  function flush() {
    if (!umamiReady()) return;
    var items = queue; queue = [];
    items.forEach(function (it) { send(it.name, it.data); });
  }
  function track(name, data) {
    try {
      if (umamiReady()) { flush(); send(name, data); }
      else if (queue.length < 50) queue.push({ name: name, data: data });
    } catch (e) { /* never block the page */ }
  }
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (umamiReady()) { flush(); clearInterval(timer); }
    else if (tries > 60) clearInterval(timer); // give up after ~30s; Umami blocked or offline
  }, 500);
  window.addEventListener("load", flush);

  // ---- Form results, observed without changing submission ----
  function formNameFor(kind) {
    return kind === "giveaway" ? "giveaway" : kind === "restaurant" ? "restaurant_waitlist" : "diner_waitlist";
  }
  function onSignupResult(kind, ok, errorType) {
    try {
      if (!ok) {
        track("form_error", { form: formNameFor(kind), error: errorType || "server" });
        return;
      }
      var props = attributionProps();
      props.page = location.pathname;
      if (kind === "giveaway") {
        track("giveaway_entry", props);
      } else {
        props.role = kind === "restaurant" ? "restaurant" : "diner";
        track("waitlist_signup", props);
      }
    } catch (e) { /* never block the page */ }
  }

  function kindFromBody(body) {
    try {
      var b = typeof body === "string" ? JSON.parse(body) : null;
      var t = b && b.p_signup_type;
      if (t === "DINER_GIVEAWAY") return "giveaway";
      if (t === "RESTAURANT") return "restaurant";
      if (t === "DINER") return "diner";
    } catch (e) {}
    return "diner";
  }

  if (typeof window.fetch === "function") {
    var nativeFetch = window.fetch;
    window.fetch = function (input, init) {
      var url = "";
      try { url = typeof input === "string" ? input : (input && input.url) || String(input || ""); } catch (e) {}
      var p = nativeFetch.apply(this, arguments);
      try {
        if (url.indexOf(SUPABASE_RPC) > -1) {
          var kind = kindFromBody(init && init.body);
          p.then(function (res) {
            try {
              res.clone().json().catch(function () { return null; }).then(function (j) {
                if (res.ok && j && j.ok === true) {
                  // Repeat entries (already_entered) are not new sign-ups.
                  if (j.already_entered !== true) onSignupResult(kind, true);
                } else {
                  onSignupResult(kind, false, "server");
                }
              }).catch(function () {});
            } catch (e) {}
          }, function () { onSignupResult(kind, false, "network"); });
        }
      } catch (e) { /* never block the page */ }
      return p;
    };
  }

  // ---- Clicks: CTAs and outbound links ----
  var CTA_RULES = [
    { label: "join_waitlist", test: function (t, href) { return /join (the )?(diner )?waitlist|back to the waitlist|go to the waitlist|^i'm a diner$/.test(t) || /(^|\/)#join$/.test(href) && /waitlist/.test(t); } },
    { label: "enter_giveaway", test: function (t) { return /enter the giveaway/.test(t); } },
    { label: "restaurant_interest", test: function (t) { return /founding partner|apply as a restaurant|^i'm a restaurant$|for restaurants/.test(t); } }
  ];

  function ctaLabel(el) {
    var explicit = el.getAttribute("data-soh-cta");
    if (explicit) return clean(explicit);
    if (el.tagName === "BUTTON" && el.type === "submit") return ""; // submits are measured by conversion events
    var t = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    var href = el.getAttribute("href") || "";
    for (var i = 0; i < CTA_RULES.length; i++) { if (CTA_RULES[i].test(t, href)) return CTA_RULES[i].label; }
    return "";
  }

  function outboundHost(a) {
    var href = a.getAttribute("href") || "";
    if (!/^https?:\/\//i.test(href)) return "";
    try {
      var u = new URL(href, location.href);
      var h = u.hostname.toLowerCase();
      if (h === location.hostname.toLowerCase() || h === "seatofhonor.com" || h === "www.seatofhonor.com") return "";
      return h;
    } catch (e) { return ""; }
  }

  document.addEventListener("click", function (ev) {
    try {
      var el = ev.target && ev.target.closest ? ev.target.closest("a, button") : null;
      if (!el) return;
      if (el.tagName === "A") {
        var host = outboundHost(el);
        if (host) { track("outbound_click", { host: host, page: location.pathname }); return; }
      }
      var label = ctaLabel(el);
      if (label) track("cta_click", { label: label, page: location.pathname });
    } catch (e) { /* never block the page */ }
  }, true);
})();
