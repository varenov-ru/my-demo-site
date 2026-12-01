/* Оболочка страницы: шапка, липкая панель, варианты hero, модалки,
   exit-intent, FAQ-трекинг, фильтр работ, reveal-анимации.
   Зависит от analytics.js (window.LAND) и quiz.js (window.LAND.quiz). */
(function () {
  "use strict";

  var L = window.LAND;
  if (!L) return;

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(selector, scope) { return (scope || doc).querySelector(selector); }
  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || doc).querySelectorAll(selector));
  }

  /* ---------- Варианты hero (?v=b|c) ---------- */
  (function heroVariant() {
    var heroes = (L.data && L.data.heroes) || {};
    var params = new URLSearchParams(location.search);
    var fromUrl = (params.get("v") || "").toLowerCase();
    var stored = "";
    try { stored = sessionStorage.getItem("land_hero_variant") || ""; } catch (e) {}
    var variant = /^[abc]$/.test(fromUrl) ? fromUrl : (/^[abc]$/.test(stored) ? stored : "a");

    if (!heroes[variant]) variant = "a";
    root.setAttribute("data-variant", variant);
    if (fromUrl && heroes[fromUrl]) {
      try { sessionStorage.setItem("land_hero_variant", fromUrl); } catch (e) {}
    }
    if (variant === "a") return;

    var h = heroes[variant];
    var kicker = $(".hero .kicker");
    var title = $(".hero__title");
    var sub = $(".hero__sub");
    var risk = $(".hero__risk");
    var cta1 = $(".hero__cta [data-quiz-open]");
    var cta2 = $(".hero__cta a.btn--outline");

    if (kicker && h.kicker) kicker.textContent = h.kicker;
    if (title && h.h1) {
      var dim = title.querySelector(".title-dim");
      title.textContent = h.h1 + " ";
      if (dim) {
        dim.textContent = h.h1Dim || "";
        title.appendChild(dim);
      } else if (h.h1Dim) {
        var span = doc.createElement("span");
        span.className = "title-dim";
        span.textContent = h.h1Dim;
        title.appendChild(span);
      }
    }
    if (sub && h.sub) sub.textContent = h.sub;
    if (cta1 && h.cta1) cta1.textContent = h.cta1;
    if (cta2 && h.cta2) cta2.textContent = h.cta2;
    if (risk && h.risk) {
      var textNode = null;
      Array.prototype.forEach.call(risk.childNodes, function (node) {
        if (node.nodeType === 3 && node.textContent.trim()) textNode = node;
      });
      if (textNode) textNode.textContent = " " + h.risk;
    }
  })();

  /* ---------- Шапка при скролле ---------- */
  var header = $("#site-header");
  var lastScrolled = null;
  function onHeaderScroll() {
    var scrolled = window.scrollY > 8;
    if (scrolled === lastScrolled) return;
    lastScrolled = scrolled;
    if (header) header.classList.toggle("is-scrolled", scrolled);
  }
  window.addEventListener("scroll", onHeaderScroll, { passive: true });
  onHeaderScroll();

  /* ---------- Липкая панель ---------- */
  var sticky = $("[data-sticky-bar]");
  var hero = $("#top");
  if (sticky) {
    sticky.hidden = false;
    doc.body.classList.add("has-sticky-bar");
    if (L.quiz && L.quiz.hasProgress()) {
      var stickyCta = sticky.querySelector("[data-quiz-open]");
      if (stickyCta) stickyCta.textContent = "Продолжить подбор";
    }
  }

  function updateSticky() {
    if (!sticky || !hero) return;
    var pastHero = hero.getBoundingClientRect().bottom < 0;
    sticky.classList.toggle("is-visible", pastHero);
  }
  window.addEventListener("scroll", updateSticky, { passive: true });
  window.addEventListener("resize", updateSticky);
  updateSticky();

  /* ---------- Модалка чек-листа ---------- */
  var leadModal = $("#lead-modal");
  var leadOpener = null;
  var leadShown = false;

  function openLead(trigger) {
    if (!leadModal) return;
    leadOpener = trigger || doc.activeElement;
    leadShown = true;
    L.track("leadmagnet_open", { entry: entryOf(trigger) });
    if (typeof leadModal.showModal === "function") leadModal.showModal();
    else leadModal.setAttribute("open", "");
    doc.body.classList.add("is-modal-open");
  }

  function closeLead() {
    if (!leadModal) return;
    if (typeof leadModal.close === "function") leadModal.close();
    else leadModal.removeAttribute("open");
    doc.body.classList.remove("is-modal-open");
    if (leadOpener && leadOpener.focus) leadOpener.focus({ preventScroll: true });
  }

  function entryOf(trigger) {
    if (!trigger) return "unknown";
    if (trigger.getAttribute && trigger.getAttribute("data-entry")) {
      return trigger.getAttribute("data-entry");
    }
    var section = trigger.closest && trigger.closest("section[id], header, footer");
    return section ? (section.id || section.tagName.toLowerCase()) : "unknown";
  }

  if (leadModal) {
    leadModal.addEventListener("click", function (event) {
      if (event.target === leadModal) closeLead();
    });
    leadModal.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeLead();
    });
    leadModal.addEventListener("close", function () {
      doc.body.classList.remove("is-modal-open");
    });
  }

  /* ---------- Кнопки открытия ---------- */
  function openQuiz(trigger) {
    if (!L.quiz) return;
    if (trigger && !trigger.getAttribute("data-entry")) {
      trigger.setAttribute("data-entry", entryOf(trigger));
    }
    L.quiz.open(trigger);
  }

  doc.addEventListener("click", function (event) {
    var quizBtn = event.target.closest("[data-quiz-open]");
    if (quizBtn) {
      event.preventDefault();
      if (quizBtn.closest(".hero") && L) L.track("hero_cta_quiz");
      openQuiz(quizBtn);
      return;
    }

    var softBtn = event.target.closest("[data-quiz-open-soft]");
    if (softBtn) {
      event.preventDefault();
      closeLead();
      setTimeout(function () { openQuiz(softBtn); }, 120);
      return;
    }

    var leadBtn = event.target.closest("[data-lead-open]");
    if (leadBtn) {
      event.preventDefault();
      openLead(leadBtn);
      return;
    }

    if (event.target.closest("[data-lead-close]")) {
      event.preventDefault();
      closeLead();
    }
  });

  /* ---------- Мессенджеры: единое событие ---------- */
  doc.addEventListener("click", function (event) {
    var link = event.target.closest("[data-msg]");
    if (!link) return;
    var channel = (link.getAttribute("data-msg") || "other").toLowerCase();
    L.track("messenger_click_" + channel, { entry: entryOf(link) });
  });

  /* ---------- FAQ ---------- */
  $$(".acc").forEach(function (item) {
    item.addEventListener("toggle", function () {
      if (!item.open) return;
      var question = item.querySelector("summary span");
      L.track("faq_open", { question: question ? question.textContent.trim() : "" });
    });
  });

  /* ---------- Фильтр работ ---------- */
  var gallery = $("[data-gallery]");
  var filters = $$(".filter");
  var CATS = ["all", "pudra", "volos", "pair"]; // порядок совпадает с content.portfolio.filters

  filters.forEach(function (button, index) {
    button.addEventListener("click", function () {
      var cat = CATS[index] || "all";
      filters.forEach(function (item) {
        var active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (!gallery) return;
      $$(".work", gallery).forEach(function (card) {
        var show = cat === "all" || card.getAttribute("data-cat") === cat;
        card.hidden = !show;
      });
      var note = $(".gallery__note");
      if (note) {
        note.hidden = cat !== "all" && $$(".work:not([hidden])", gallery).length === 0;
      }
    });
  });

  /* ---------- Подход: табы ---------- */
  (function approachTabs() {
    var wrap = $("[data-approach]");
    if (!wrap) return;
    var tabs = $$("[data-approach-tab]", wrap);
    var panels = $$("[data-approach-panel]", wrap);
    if (!tabs.length) return;

    function activate(num) {
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-approach-tab") === num;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      panels.forEach(function (p) {
        p.classList.toggle("is-active", p.getAttribute("data-approach-panel") === num);
      });
    }

    tabs.forEach(function (t) {
      t.addEventListener("click", function () { activate(t.getAttribute("data-approach-tab")); });
      t.addEventListener("keydown", function (e) {
        var i = tabs.indexOf(t);
        var next = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (next) { e.preventDefault(); next.focus(); activate(next.getAttribute("data-approach-tab")); }
      });
    });

    // первая активная
    activate(tabs[0].getAttribute("data-approach-tab"));
  })();

  /* ---------- Reveal-анимации ---------- */
  if (!reduceMotion && "IntersectionObserver" in window) {
    var targets = $$(".section__head, .card, .work, .trust__item, .price-box, .contacts, .timeline__item, .service, .approach__panel");
    targets.forEach(function (node) { node.classList.add("reveal"); });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    targets.forEach(function (node) { io.observe(node); });
  }

  /* ---------- Exit-intent: один раз за сессию ---------- */
  (function exitIntent() {
    var KEY = "land_exit_shown";
    var shown = false;
    try { shown = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
    if (shown) return;

    var started = Date.now();
    function fire() {
      if (shown) return;
      shown = true;
      try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
      L.track("exit_intent_shown", { after_seconds: Math.round((Date.now() - started) / 1000) });
      if (!leadShown && leadModal && !doc.querySelector("dialog[open]") && Date.now() - started > 15000) {
        openLead(null);
      }
    }

    doc.addEventListener("mouseout", function (event) {
      if (event.relatedTarget || event.clientY > 8) return;
      fire();
    });

    // На тач-устройствах «выход» ловим по уходу со страницы.
    if (window.matchMedia("(hover: none)").matches) {
      doc.addEventListener("visibilitychange", function () {
        if (doc.visibilityState === "hidden") fire();
      });
    }
  })();

  /* ---------- Мелочи ---------- */
  // Внешние ссылки без rel — не должно быть, но подстрахуемся для target=_blank.
  $$('a[target="_blank"]').forEach(function (link) {
    if (!link.rel) link.rel = "noopener";
  });
})();
