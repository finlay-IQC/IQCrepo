/* =========================================================================
   Cotswold Construction — Funnel JS
   1. Capture UTM / click IDs on arrival, persist in sessionStorage.
   2. Append stored params to internal links marked data-carry-utm.
   3. Pass stored params into the GoHighLevel form iframe (hidden fields).
   4. Sticky bottom CTA: shows after the hero, hides while the form is on screen.
   5. FAQ accordion (one open at a time).
   6. Current year in the footer.
   No dependencies.
   ========================================================================= */
(function () {
  "use strict";

  var TRACKED = [
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "fbclid", "gclid", "ttclid", "msclkid"
  ];
  var STORE_KEY = "cc_utms";

  function readStore() {
    try { return JSON.parse(sessionStorage.getItem(STORE_KEY) || "{}"); }
    catch (e) { return {}; }
  }
  function writeStore(obj) {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(obj)); }
    catch (e) { /* storage blocked: links still work, just without UTMs */ }
  }

  /* ---------- 1. capture (first touch wins within the session) ---------- */
  function captureParams() {
    var stored = readStore();
    var params = new URLSearchParams(window.location.search);
    var changed = false;
    TRACKED.forEach(function (key) {
      var val = params.get(key);
      if (val && !stored[key]) { stored[key] = val; changed = true; }
    });
    if (changed) writeStore(stored);
    return stored;
  }

  function toQuery(params) {
    return Object.keys(params).map(function (k) {
      return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]);
    }).join("&");
  }

  function appendQuery(url, qs) {
    if (!qs) return url;
    var hashIndex = url.indexOf("#");
    var hash = hashIndex > -1 ? url.slice(hashIndex) : "";
    var base = hashIndex > -1 ? url.slice(0, hashIndex) : url;
    return base + (base.indexOf("?") === -1 ? "?" : "&") + qs + hash;
  }

  /* ---------- 2. carry params on internal funnel links ---------- */
  function decorateLinks(params) {
    var qs = toQuery(params);
    if (!qs) return;
    document.querySelectorAll("a[data-carry-utm]").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || href.indexOf("tel:") === 0) return;
      a.setAttribute("href", appendQuery(href, qs));
    });
  }

  /* ---------- 3. feed params into the GHL form ----------
     GoHighLevel forms pre-fill any field whose "Query Key" matches a URL
     parameter on the iframe src. In the GHL form builder, add Hidden fields
     with query keys: utm_source, utm_medium, utm_campaign, utm_content,
     utm_term, fbclid, gclid, ttclid, msclkid. Without those hidden fields
     the values are simply ignored. */
  function feedFormIframe(params) {
    var qs = toQuery(params);
    if (!qs) return;
    var frames = document.querySelectorAll(
      'iframe[src*="leadconnectorhq.com/widget/form"], iframe[src*="msgsndr.com"], iframe[data-ghl-form]'
    );
    frames.forEach(function (frame) {
      if (frame.getAttribute("data-utm-fed")) return;
      var src = frame.getAttribute("src") || frame.getAttribute("data-src") || "";
      if (!src) return;
      frame.setAttribute(frame.getAttribute("src") ? "src" : "data-src", appendQuery(src, qs));
      frame.setAttribute("data-utm-fed", "1");
    });
  }

  /* ---------- 4. sticky CTA ---------- */
  function stickyCta() {
    var bar = document.querySelector("[data-sticky-cta]");
    var hero = document.querySelector("[data-hero]");
    var form = document.getElementById("form");
    if (!bar || !hero || !("IntersectionObserver" in window)) return;

    var pastHero = false;
    var formVisible = false;
    function update() {
      var show = pastHero && !formVisible;
      bar.classList.toggle("is-visible", show);
      bar.setAttribute("aria-hidden", show ? "false" : "true");
      bar.querySelectorAll("a").forEach(function (a) {
        a.tabIndex = show ? 0 : -1;
      });
    }
    new IntersectionObserver(function (entries) {
      pastHero = !entries[0].isIntersecting;
      update();
    }, { threshold: 0 }).observe(hero);
    if (form) {
      new IntersectionObserver(function (entries) {
        formVisible = entries[0].isIntersecting;
        update();
      }, { threshold: 0.15 }).observe(form);
    }
    update();
  }

  /* ---------- 5. FAQ accordion: native <details>, one open at a time ---------- */
  function faq() {
    var items = document.querySelectorAll(".faq details");
    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        items.forEach(function (other) {
          if (other !== item) other.open = false;
        });
      });
    });
  }

  /* ---------- 6. footer year ---------- */
  function year() {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  function init() {
    var params = captureParams();
    decorateLinks(params);
    feedFormIframe(params);
    stickyCta();
    faq();
    year();
    /* GHL's form_embed.js can swap the iframe in after load: try again once. */
    window.addEventListener("load", function () { feedFormIframe(readStore()); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
