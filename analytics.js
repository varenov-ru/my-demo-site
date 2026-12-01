/* Аналитика: UTM, события в dataLayer и Яндекс.Метрику.
   Все имена событий фиксированы — список в README. */
(function () {
  "use strict";

  var el = document.getElementById("site-data");
  var data = {};
  try { data = JSON.parse(el ? el.textContent : "{}"); } catch (e) { data = {}; }

  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "yclid", "gclid"];
  var meta = data.analytics || {};
  var metrikaId = String(meta.metrikaId || "");

  /* --- UTM: снимаем с URL и держим в sessionStorage --- */
  var stored = {};
  try { stored = JSON.parse(sessionStorage.getItem("land_utm") || "{}"); } catch (e) { stored = {}; }

  var fresh = {};
  var params = new URLSearchParams(location.search);
  UTM_KEYS.forEach(function (key) {
    var value = params.get(key);
    if (value) fresh[key] = value.slice(0, 200);
  });

  var utm = Object.assign({}, stored, fresh);
  if (Object.keys(fresh).length) {
    try { sessionStorage.setItem("land_utm", JSON.stringify(utm)); } catch (e) {}
  }

  /* --- dataLayer --- */
  window.dataLayer = window.dataLayer || [];

  function track(event, payload) {
    var body = Object.assign({ event: event }, payload || {});
    window.dataLayer.push(body);
    if (window.ym && /^\d+$/.test(metrikaId)) {
      try { window.ym(Number(metrikaId), "reachGoal", event, payload || {}); } catch (e) {}
    }
    if (window.__LAND_DEBUG) console.info("[track]", event, payload || {});
  }

  /* --- Яндекс.Метрика: грузим только с настоящим ID --- */
  if (/^\d+$/.test(metrikaId) && !window.ym) {
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      var s = e.createElement(t);
      var f = e.getElementsByTagName(t)[0];
      s.async = 1;
      s.src = "https://mc.yandex.ru/metrika/tag.js";
      f.parentNode.insertBefore(s, f);
    })(window, document, "script", 0, "ym");
    window.ym(Number(metrikaId), "init", {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: true
    });
  }

  /* --- Микроконверсии страницы --- */
  var scrollSent = false;
  function onScroll() {
    if (scrollSent) return;
    var doc = document.documentElement;
    var depth = (window.scrollY + window.innerHeight) / doc.scrollHeight;
    if (depth >= 0.75) {
      scrollSent = true;
      track("scroll_75");
      window.removeEventListener("scroll", onScroll);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  setTimeout(function () { track("engaged_30s"); }, 30000);

  document.addEventListener("click", function (event) {
    var phone = event.target.closest('a[href^="tel:"]');
    if (phone) track("phone_click");
  });

  window.LAND = {
    data: data,
    utm: function () { return Object.assign({}, utm); },
    track: track,
    meta: meta,
    variant: function () { return document.documentElement.getAttribute("data-variant") || "a"; }
  };
})();
