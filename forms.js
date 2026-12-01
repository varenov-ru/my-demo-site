/* Формы: маска телефона, валидация, отправка JSON на webhook,
   состояния loading / success / error. */
(function () {
  "use strict";

  var L = window.LAND;
  var F = (L && L.data.forms) || {};
  var T = (L && L.data.tokens) || {};

  function digits(value) { return String(value || "").replace(/\D/g, ""); }

  function isPhoneLike(value) {
    return /^[+\d\s()\-]+$/.test(String(value || "").trim()) && digits(value).length >= 2;
  }

  function formatPhone(value) {
    var d = digits(value);
    if (!d) return "";
    if (d[0] === "8") d = "7" + d.slice(1);
    if (d[0] !== "7") d = "7" + d;
    d = d.slice(0, 11);
    var out = "+7";
    if (d.length > 1) out += " (" + d.slice(1, 4);
    if (d.length >= 5) out += ") " + d.slice(4, 7);
    if (d.length >= 8) out += "-" + d.slice(7, 9);
    if (d.length >= 10) out += "-" + d.slice(9, 11);
    return out;
  }

  function isValidContact(value) {
    var v = String(value || "").trim();
    if (!v) return false;
    if (digits(v).length >= 11 && isPhoneLike(v)) return true;
    if (/^@[A-Za-z0-9_.]{3,}$/.test(v)) return true;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return true;
    return false;
  }

  function messengerHref(channel) {
    if (channel === "max") return T.max || "#";
    if (channel === "whatsapp") return T.whatsapp || T.telegram || "#";
    return T.telegram || "#";
  }

  function buildPayload(extra) {
    var utm = (L && L.utm) ? L.utm() : {};
    return Object.assign(
      {
        page: location.pathname,
        url: location.href,
        variant: (L && L.variant) ? L.variant() : "a",
        utm: utm,
        yclid: utm.yclid || "",
        gclid: utm.gclid || "",
        timestamp: new Date().toISOString()
      },
      extra || {}
    );
  }

  function submitLead(payload) {
    var url = (L && L.data && L.data.analytics && L.data.analytics.webhook) || "";
    var demo = !url || url.indexOf("{{") !== -1;

    if (demo) {
      // Демо-режим: webhook не настроен. Заявка не теряется — пишем в консоль.
      if (window.__LAND_DEBUG) console.info("[lead:demo]", payload);
      return new Promise(function (resolve) {
        setTimeout(function () { resolve({ demo: true }); }, 350);
      });
    }

    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true
    }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json().catch(function () { return {}; });
    });
  }

  function setStatus(node, message, kind) {
    if (!node) return;
    node.textContent = message || "";
    node.className = "form__status" + (kind ? " is-" + kind : "");
  }

  function fieldError(input, message) {
    input.classList.toggle("is-invalid", !!message);
    var holder = input.parentElement.querySelector(".field__error");
    if (!holder) {
      holder = document.createElement("span");
      holder.className = "field__error";
      input.parentElement.appendChild(holder);
    }
    holder.textContent = message || "";
  }

  function validateForm(form) {
    var ok = true;
    var name = form.querySelector('[name="name"]');
    var contact = form.querySelector('[name="contact"]');
    var consent = form.querySelector('[name="consent"]');

    if (name && !name.value.trim()) {
      fieldError(name, F.nameError || "Укажите имя");
      ok = false;
    } else if (name) {
      fieldError(name, "");
    }

    if (contact && !isValidContact(contact.value)) {
      fieldError(contact, digits(contact.value).length >= 2 ? (F.phoneError || "Проверьте контакт") : (F.contactError || "Укажите контакт"));
      ok = false;
    } else if (contact) {
      fieldError(contact, "");
    }

    if (consent && !consent.checked) {
      consent.closest(".consent").classList.add("is-invalid");
      ok = false;
    } else if (consent) {
      consent.closest(".consent").classList.remove("is-invalid");
    }

    return ok;
  }

  function successMarkup(channel) {
    var href = messengerHref(channel);
    var label = channel === "max" ? "MAX" : channel === "whatsapp" ? "WhatsApp" : "Telegram";
    return (
      '<div class="form__success">' +
      '<p class="form__status is-success"><strong>' + (F.successTitle || "Заявка у нас") + "</strong></p>" +
      '<p class="form__note">' + (F.successText || "Ответим в течение 30 минут.") + "</p>" +
      '<a class="btn btn--outline btn--full" style="margin-top:12px" href="' + href + '" onclick="window.LAND&&window.LAND.track(\'thankyou_messenger_click\')" rel="noopener">' + label + "</a>" +
      "</div>"
    );
  }

  function initInlineForm(form) {
    var nameInput = form.querySelector('[name="name"]');
    var contactInput = form.querySelector('[name="contact"]');
    var status = form.querySelector(".form__status");
    var button = form.querySelector('button[type="submit"]');
    var formId = form.getAttribute("data-form") || "inline";

    if (contactInput) {
      contactInput.addEventListener("input", function () {
        if (!isPhoneLike(contactInput.value)) return;
        var value = formatPhone(contactInput.value);
        if (value !== contactInput.value) contactInput.value = value;
      });
    }

    [nameInput, contactInput].forEach(function (input) {
      if (!input) return;
      input.addEventListener("blur", function () {
        if (input === contactInput && input.value && !isValidContact(input.value)) {
          fieldError(input, F.contactError || "Проверьте контакт");
        } else {
          fieldError(input, "");
        }
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      setStatus(status, "");

      if (form.querySelector('[name="company"]').value) return; // honeypot
      if (!validateForm(form)) {
        var invalid = form.querySelector(".is-invalid");
        if (invalid) invalid.focus();
        return;
      }

      var channel = (form.querySelector('[name="channel"]:checked') || {}).value || "telegram";
      var payload = buildPayload({
        name: nameInput.value.trim(),
        contact: contactInput.value.trim(),
        phone: isPhoneLike(contactInput.value) ? digits(contactInput.value) : "",
        channel: channel,
        form: formId,
        source: form.closest("section") ? form.closest("section").id : ""
      });

      button.disabled = true;
      button.classList.add("is-loading");
      var label = button.textContent;
      button.textContent = F.sending || "Отправляем…";
      setStatus(status, F.sending || "Отправляем…");

      submitLead(payload)
        .then(function () {
          L.track(formId === "inline_b" ? "form_submit_inline_b" : "form_submit_inline_a", { channel: channel });
          var holder = document.createElement("div");
          holder.innerHTML = successMarkup(channel);
          form.replaceWith(holder.firstElementChild);
        })
        .catch(function () {
          button.disabled = false;
          button.classList.remove("is-loading");
          button.textContent = label;
          setStatus(status, F.errorText || "Не отправилось. Попробуйте ещё раз.", "error");
        });
    });
  }

  document.querySelectorAll('form[data-form^="inline_"]').forEach(initInlineForm);

  window.LAND = window.LAND || {};
  window.LAND.submitLead = submitLead;
  window.LAND.buildPayload = buildPayload;
  window.LAND.isValidContact = isValidContact;
  window.LAND.formatPhone = formatPhone;
  window.LAND.messengerHref = messengerHref;
})();
