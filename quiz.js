/* Квиз: 6 шагов, автопереход, прогресс, «Назад», сохранение в localStorage,
   экран результата и thank-you. Без внешних библиотек. */
(function () {
  "use strict";

  var L = window.LAND;
  if (!L) return;

  var Q = L.data.quiz;
  var F = L.data.forms;
  var T = L.data.tokens;
  var steps = Q.steps.slice();
  var TOTAL = steps.length + 1; // 5 вопросов + контакты = 6 шагов
  var STORE = "land_quiz_v1";

  var modal = document.getElementById("quiz-modal");
  if (!modal) return;

  var body = modal.querySelector("[data-quiz-body]");
  var backBtn = modal.querySelector("[data-quiz-back]");
  var stepLabel = modal.querySelector("[data-quiz-step-label]");
  var bar = modal.querySelector("[data-quiz-bar]");
  var barFill = modal.querySelector("[data-quiz-bar-fill]");
  var head = modal.querySelector(".modal__head");

  var state = { step: 0, answers: {}, started: false, sent: false, technique: "" };
  var channel = "telegram";
  var opener = null;
  var advanceTimer = null;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORE) || "{}");
      if (saved && saved.answers) {
        state.answers = saved.answers || {};
        state.step = Math.min(saved.step || 0, steps.length);
        state.started = !!saved.started;
        state.sent = !!saved.sent;
      }
    } catch (e) {}
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        step: state.step,
        answers: state.answers,
        started: state.started,
        sent: state.sent
      }));
    } catch (e) {}
  }

  function clearSaved() {
    try { localStorage.removeItem(STORE); } catch (e) {}
  }

  function techniqueFor() {
    var a = state.answers;
    var current = a.current || "";
    var result = a.result || "";
    var priority = a.priority || "";

    if (current.indexOf("старый") !== -1 || current.indexOf("неудачной") !== -1) {
      return Q.techniques.cover;
    }
    if (result.indexOf("Волоски") !== -1) return Q.techniques.mixed;
    if (result.indexOf("Чётче") !== -1) return Q.techniques.powder;
    if (priority.indexOf("Перекрыть") !== -1) return Q.techniques.cover;
    if (priority.indexOf("держалось") !== -1) return Q.techniques.powder;
    if (result.indexOf("натурально") !== -1) return Q.techniques.strokes;
    return Q.techniques.powder;
  }

  function progress(step) {
    var human = Math.min(step + 1, TOTAL);
    var percent = Math.round((human / TOTAL) * 100);
    if (stepLabel) stepLabel.textContent = Q.stepLabel + " " + human + " " + Q.of + " " + TOTAL;
    if (barFill) barFill.style.width = percent + "%";
    if (bar) bar.setAttribute("aria-valuenow", String(human));
    if (backBtn) backBtn.hidden = step === 0;
  }

  function focusFirst(selector) {
    var node = body.querySelector(selector);
    if (node) node.focus({ preventScroll: true });
  }

  function renderQuestion(index) {
    var step = steps[index];
    var current = state.answers[step.id];
    progress(index);

    var html = '<h3 class="quiz-question" tabindex="-1">' + esc(step.question) + "</h3>";
    html += '<p class="quiz-hint">' + esc(step.hint) + "</p>";
    html += '<div class="quiz-options" role="group" aria-label="' + esc(step.question) + '">';
    step.options.forEach(function (option) {
      var selected = current === option.value;
      html += '<button type="button" class="quiz-option' + (selected ? " is-selected" : "") + '"' +
        ' data-value="' + esc(option.value) + '" aria-pressed="' + (selected ? "true" : "false") + '">' +
        '<span class="quiz-option__icon" aria-hidden="true"></span>' +
        '<span class="quiz-option__text">' + esc(option.value) + "</span></button>";
    });
    html += "</div>";

    body.innerHTML = html;
    focusFirst(".quiz-question");
  }

  function renderContact() {
    progress(steps.length);

    var html = '<h3 class="quiz-question" tabindex="-1">' + esc(Q.contact.question) + "</h3>";
    html += '<p class="quiz-hint">' + esc(Q.contact.hint) + "</p>";
    html += '<div class="quiz-contact">' +
      '<div class="field"><label for="q-name">' + esc(F.nameLabel) + "</label>" +
      '<input id="q-name" name="name" type="text" autocomplete="given-name" placeholder="' + esc(F.namePlaceholder) + '" required></div>' +
      '<div class="field"><label for="q-contact">' + esc(F.contactLabel) + "</label>" +
      '<input id="q-contact" name="contact" type="text" inputmode="text" autocomplete="tel" placeholder="' + esc(F.contactPlaceholder) + '" required></div>' +
      '<div class="field"><span class="quiz-hint" style="margin:0 0 4px;display:block">' + esc(F.channelLabel) + "</span>" +
      '<div class="form__channels" role="radiogroup" aria-label="' + esc(F.channelLabel) + '">' +
      '<label class="chip"><input type="radio" name="q-channel" value="telegram" checked><span>Telegram</span></label>' +
      '<label class="chip"><input type="radio" name="q-channel" value="max"><span>MAX</span></label>' +
      '<label class="chip"><input type="radio" name="q-channel" value="whatsapp"><span>WhatsApp</span></label>' +
      "</div></div></div>";
    html += '<label class="consent"><input type="checkbox" name="q-consent" value="1">' +
      "<span>" + esc(F.consentPrefix) + ' <a href="privacy.html" target="_blank" rel="noopener">' + esc(F.consentLink) + "</a> " + esc(F.consentSuffix) + "</span></label>";
    html += '<p class="form__status" role="status" aria-live="polite"></p>';
    html += '<button class="btn btn--primary btn--full" type="button" data-quiz-submit>' + esc(Q.nextCta) + "</button>";
    html += '<p class="form__note">' + esc(F.hint) + "</p>";

    body.innerHTML = html;

    var contact = body.querySelector("#q-contact");
    if (contact) {
      contact.addEventListener("input", function () {
        if (/^[+\d\s()\-]+$/.test(contact.value) && contact.value.length > 2) {
          contact.value = L.formatPhone(contact.value);
        }
      });
    }
    focusFirst(".quiz-question");
  }

  function renderResult() {
    progress(TOTAL);
    state.technique = techniqueFor();

    function row(label, value) {
      return value ? "<li>" + esc(label) + ": " + esc(value) + "</li>" : "";
    }

    var html = '<span class="quiz-result__badge">' + esc(Q.resultTitle) + "</span>";
    html += '<h3 class="quiz-question" tabindex="-1">' + esc(Q.resultTechnique.replace("{technique}", state.technique)) + "</h3>";
    html += '<ul class="quiz-result__list">' +
      row("Сейчас", state.answers.current) +
      row("Хотите", state.answers.result) +
      row("Кожа", state.answers.skin) +
      row("Срок", state.answers.when) +
      "</ul>";
    html += '<p class="quiz-hint">' + esc(Q.resultText.replace("{channel}", channelLabel())) + "</p>";
    html += '<p class="quiz-hint">' + esc(Q.resultBonus) + "</p>";
    html += '<p class="form__status" role="status" aria-live="polite"></p>';
    html += '<button class="btn btn--primary btn--full" type="button" data-quiz-send>' + esc(Q.submit) + "</button>";
    html += '<p class="form__note">' + esc(F.hint) + "</p>";

    body.innerHTML = html;
    focusFirst(".quiz-question");
  }

  function channelLabel() {
    if (channel === "max") return "MAX";
    if (channel === "whatsapp") return "WhatsApp";
    return "Telegram";
  }

  function renderThanks() {
    var href = L.messengerHref(channel);
    progress(TOTAL);
    body.innerHTML =
      '<div class="quiz-thanks">' +
      '<div class="quiz-thanks__icon" aria-hidden="true">✓</div>' +
      '<h3 class="quiz-question" tabindex="-1">' + esc(Q.thankTitle) + "</h3>" +
      '<p class="quiz-hint">' + esc(Q.thankText.replace("{channel}", channelLabel())) + "</p>" +
      '<a class="btn btn--primary btn--full" href="' + esc(href) + '" data-msg="' + esc(channel) + '" rel="noopener">' +
      esc(Q.thankMessenger.replace("{channel}", channelLabel())) + "</a>" +
      '<p class="form__note" style="margin-top:12px">' + esc(F.hint) + "</p>" +
      "</div>";
    focusFirst(".quiz-question");
  }

  function go(step) {
    clearTimeout(advanceTimer);
    state.step = Math.max(0, Math.min(step, TOTAL));
    save();

    if (state.step < steps.length) renderQuestion(state.step);
    else if (state.step === steps.length) renderContact();
    else if (state.step === steps.length + 1) renderResult();

    if (state.started && state.step > 0 && state.step < TOTAL) {
      L.track("quiz_step_" + Math.min(state.step + 1, TOTAL), { step_name: steps[Math.min(state.step, steps.length - 1)].id });
    }
  }

  function start() {
    state.started = true;
    state.sent = false;
    L.track("quiz_start", { entry: opener ? opener.getAttribute("data-entry") || "unknown" : "unknown" });
    go(state.step || 0);
  }

  function onOptionClick(event) {
    var button = event.target.closest(".quiz-option");
    if (!button) return;
    var step = steps[state.step];
    if (!step) return;

    state.answers[step.id] = button.dataset.value;
    Array.prototype.forEach.call(body.querySelectorAll(".quiz-option"), function (node) {
      var active = node === button;
      node.classList.toggle("is-selected", active);
      node.setAttribute("aria-pressed", active ? "true" : "false");
    });
    save();

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    advanceTimer = setTimeout(function () { go(state.step + 1); }, reduce ? 0 : 180);
  }

  function validateContactStep() {
    var name = body.querySelector("#q-name");
    var contact = body.querySelector("#q-contact");
    var consent = body.querySelector("[name=q-consent]");
    var status = body.querySelector(".form__status");
    var ok = true;

    function mark(input, message) {
      input.classList.toggle("is-invalid", !!message);
      var holder = input.parentElement.querySelector(".field__error");
      if (!holder) {
        holder = document.createElement("span");
        holder.className = "field__error";
        input.parentElement.appendChild(holder);
      }
      holder.textContent = message || "";
    }

    if (!name.value.trim()) { mark(name, F.nameError); ok = false; } else mark(name, "");
    if (!L.isValidContact(contact.value)) { mark(contact, F.contactError); ok = false; } else mark(contact, "");

    if (!consent.checked) {
      consent.closest(".consent").classList.add("is-invalid");
      ok = false;
    } else {
      consent.closest(".consent").classList.remove("is-invalid");
    }

    if (!ok && status) {
      status.textContent = F.consentError;
      status.className = "form__status is-error";
    } else if (status) {
      status.textContent = "";
      status.className = "form__status";
    }
    return ok;
  }

  function contactData() {
    var name = body.querySelector("#q-name");
    var contact = body.querySelector("#q-contact");
    var checked = body.querySelector('[name="q-channel"]:checked');
    channel = checked ? checked.value : "telegram";
    return {
      name: name ? name.value.trim() : "",
      contact: contact ? contact.value.trim() : ""
    };
  }

  function send() {
    var status = body.querySelector(".form__status");
    var button = body.querySelector("[data-quiz-send]");
    var payload = L.buildPayload({
      name: state.contact.name,
      contact: state.contact.contact,
      phone: /^\+\d/.test(state.contact.contact) ? state.contact.contact.replace(/\D/g, "") : "",
      channel: channel,
      form: "quiz",
      quiz_answers: Object.assign({}, state.answers, { technique: state.technique }),
      source: "quiz"
    });

    if (button) {
      button.disabled = true;
      button.classList.add("is-loading");
      button.textContent = F.sending;
    }
    if (status) {
      status.textContent = F.sending;
      status.className = "form__status";
    }

    L.submitLead(payload)
      .then(function () {
        state.sent = true;
        save();
        clearSaved();
        L.track("quiz_complete", {
          technique: state.technique,
          channel: channel,
          answers: state.answers
        });
        renderThanks();
      })
      .catch(function () {
        if (button) {
          button.disabled = false;
          button.classList.remove("is-loading");
          button.textContent = Q.submit;
        }
        if (status) {
          status.textContent = F.errorText;
          status.className = "form__status is-error";
        }
      });
  }

  function open(trigger) {
    opener = trigger || document.activeElement;
    load();
    if (state.sent) {
      state = { step: 0, answers: {}, started: false, sent: false, technique: "" };
      state.started = true;
      go(0);
    } else if (state.started && (state.step > 0 || Object.keys(state.answers).length)) {
      go(state.step);
    } else {
      resetIntro();
    }
    if (typeof modal.showModal === "function") modal.showModal();
    else modal.setAttribute("open", "");
    document.body.classList.add("is-modal-open");
  }

  function resetIntro() {
    body.innerHTML =
      '<p class="modal__eyebrow">Подбор за 1 минуту</p>' +
      '<h2 class="modal__title" id="quiz-title">' + esc(Q.title) + "</h2>" +
      '<p class="modal__sub">' + esc(Q.sub) + "</p>" +
      '<button class="btn btn--primary" type="button" data-quiz-start>' + esc(Q.startCta) + "</button>" +
      '<p class="form__note">' + esc(F.hint) + "</p>";
    if (backBtn) backBtn.hidden = true;
    if (stepLabel) stepLabel.textContent = Q.stepLabel + " 1 " + Q.of + " " + TOTAL;
    if (barFill) barFill.style.width = "0%";
  }

  function close() {
    clearTimeout(advanceTimer);
    save();
    if (typeof modal.close === "function") modal.close();
    else modal.removeAttribute("open");
    document.body.classList.remove("is-modal-open");
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  body.addEventListener("click", function (event) {
    if (event.target.closest("[data-quiz-start]")) { start(); return; }
    if (event.target.closest(".quiz-option")) { onOptionClick(event); return; }

    if (event.target.closest("[data-quiz-submit]")) {
      if (!validateContactStep()) return;
      state.contact = contactData();
      state.step = steps.length + 1;
      save();
      renderResult();
      return;
    }

    if (event.target.closest("[data-quiz-send]")) { send(); }
  });

  body.addEventListener("keydown", function (event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    var options = Array.prototype.slice.call(body.querySelectorAll(".quiz-option"));
    var index = options.indexOf(document.activeElement);
    if (index === -1) return;
    event.preventDefault();
    var next = event.key === "ArrowDown" ? index + 1 : index - 1;
    if (options[next]) options[next].focus();
  });

  backBtn.addEventListener("click", function () {
    if (state.step > 0) go(state.step - 1);
  });

  modal.querySelectorAll("[data-quiz-close]").forEach(function (button) {
    button.addEventListener("click", close);
  });

  modal.addEventListener("close", function () {
    document.body.classList.remove("is-modal-open");
    if (document.activeElement === document.body && opener) opener.focus({ preventScroll: true });
  });

  modal.addEventListener("cancel", function (event) {
    event.preventDefault();
    close();
  });

  /* Наружу: открыть квиз программно (кнопки страницы) */
  window.LAND.quiz = {
    open: open,
    close: close,
    hasProgress: function () {
      try {
        var saved = JSON.parse(localStorage.getItem(STORE) || "{}");
        return !!(saved && saved.answers && Object.keys(saved.answers).length >= 2 && !saved.sent);
      } catch (e) { return false; }
    }
  };
})();
