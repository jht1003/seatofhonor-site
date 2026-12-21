/* Seat of Honor™ Meta Pixel loader. Plain JS, no dependencies.
 *
 * SETUP (one place only):
 *   Put the numeric Meta Pixel ID (Meta Events Manager / Business Suite > Data sources >
 *   Datasets > your Pixel, "Dataset ID", 15 to 16 digits) between the quotes below.
 *   Example: var META_PIXEL_ID = "1234567890123456";
 *
 *   While META_PIXEL_ID is empty or not a numeric ID (for example a placeholder such as
 *   "YOUR_PIXEL_ID"), this file does nothing: no Meta script is loaded, no cookies are set,
 *   and no errors are thrown.
 *
 * Events:
 *   - "PageView": fired on every page that loads this file.
 *   - "Lead": fired by assets/js/main.js after a waitlist sign-up is successfully delivered
 *     (homepage diner form and /giveaway entry form). Exposed as window.sohMetaLead(params).
 *
 * No personal form data (name, email, ZIP) is sent to Meta by this site's code.
 */
(function () {
  "use strict";

  // ---- Meta Pixel ID (the only setting) ----
  var META_PIXEL_ID = "1502604905333815";
  // ------------------------------------------

  var id = String(META_PIXEL_ID || "").trim();
  var enabled = /^\d{5,20}$/.test(id);

  // Safe no-op until a real numeric Pixel ID is configured.
  window.sohMetaLead = function () {};
  window.sohMetaPixelEnabled = enabled;
  if (!enabled) return;

  /* Meta Pixel base code */
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0";
    n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
    s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  /* End Meta Pixel base code */

  window.fbq("init", id);
  window.fbq("track", "PageView");

  window.sohMetaLead = function (params) {
    try { if (typeof window.fbq === "function") window.fbq("track", "Lead", params || {}); } catch (e) { /* never block the form */ }
  };
})();
