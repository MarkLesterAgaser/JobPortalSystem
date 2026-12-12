/* ==========================================================================
   JobPortalSystem — Design v7 Interactive Controller
   Handles reusable confirmation modals (replacing window.confirm) & KPI cards.
   ========================================================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    initConfirmationModal();
    initClickableKpiCards();
  });

  function initConfirmationModal() {
    var backdrop = document.getElementById("v7ConfirmBackdrop");
    if (!backdrop) return;

    var titleEl = document.getElementById("v7ConfirmTitle");
    var msgEl = document.getElementById("v7ConfirmMessage");
    var cancelBtn = document.getElementById("v7ConfirmCancel");
    var okBtn = document.getElementById("v7ConfirmOk");

    var pendingAction = null;
    var lastFocused = null;

    function openModal(options) {
      lastFocused = document.activeElement;
      titleEl.textContent = options.title || "Confirm Action";
      msgEl.textContent = options.message || "Are you sure you want to proceed?";
      okBtn.textContent = options.confirmText || "Confirm";

      okBtn.classList.remove("v7-btn--primary", "v7-btn--danger");
      if (options.variant === "danger") {
        okBtn.classList.add("v7-btn--danger");
      } else {
        okBtn.classList.add("v7-btn--primary");
      }

      pendingAction = options.onConfirm || null;
      backdrop.classList.add("is-open");
      backdrop.setAttribute("aria-hidden", "false");
      okBtn.focus();
    }

    function closeModal() {
      backdrop.classList.remove("is-open");
      backdrop.setAttribute("aria-hidden", "true");
      pendingAction = null;
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }

    cancelBtn.addEventListener("click", closeModal);

    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) {
        closeModal();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && backdrop.classList.contains("is-open")) {
        closeModal();
      }
    });

    okBtn.addEventListener("click", function () {
      var action = pendingAction;
      closeModal();
      if (typeof action === "function") {
        action();
      }
    });

    // Delegate clicks on elements with [data-confirm]
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-confirm]");
      if (!trigger) return;

      if (trigger.tagName === "FORM") return;

      e.preventDefault();
      e.stopImmediatePropagation();

      var message = trigger.getAttribute("data-confirm");
      var title = trigger.getAttribute("data-confirm-title") || "Confirm Action";
      var confirmText = trigger.getAttribute("data-confirm-ok") || "Confirm";
      var variant = trigger.getAttribute("data-confirm-variant") || "primary";

      openModal({
        title: title,
        message: message,
        confirmText: confirmText,
        variant: variant,
        onConfirm: function () {
          if (trigger.tagName === "A" && trigger.href) {
            window.location.href = trigger.href;
          } else if (trigger.form) {
            if (trigger.name) {
              var hidden = document.createElement("input");
              hidden.type = "hidden";
              hidden.name = trigger.name;
              hidden.value = trigger.value || "1";
              trigger.form.appendChild(hidden);
            }
            trigger.form.dataset.v7Confirmed = "true";
            if (typeof trigger.form.requestSubmit === "function") {
              trigger.form.requestSubmit();
            } else {
              trigger.form.submit();
            }
          }
        }
      });
    }, true);

    // Delegate form submissions with [data-confirm]
    document.addEventListener("submit", function (e) {
      var form = e.target;
      if (!form || !form.hasAttribute("data-confirm")) return;

      if (form.dataset.v7Confirmed === "true") {
        delete form.dataset.v7Confirmed;
        return;
      }

      e.preventDefault();
      e.stopImmediatePropagation();
      var submitter = e.submitter;

      openModal({
        title: form.getAttribute("data-confirm-title") || "Confirm Action",
        message: form.getAttribute("data-confirm"),
        confirmText: form.getAttribute("data-confirm-ok") || "Confirm",
        variant: form.getAttribute("data-confirm-variant") || "primary",
        onConfirm: function () {
          form.dataset.v7Confirmed = "true";
          if (typeof form.requestSubmit === "function") {
            form.requestSubmit(submitter);
          } else {
            form.submit();
          }
        }
      });
    }, true);
  }

  function initClickableKpiCards() {
    var cards = document.querySelectorAll(".kpi-card[data-href]");
    cards.forEach(function (card) {
      card.setAttribute("role", "link");
      card.setAttribute("tabindex", "0");

      card.addEventListener("click", function (e) {
        if (e.target.closest("a, button")) return;
        var href = card.getAttribute("data-href");
        if (href) window.location.href = href;
      });

      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          var href = card.getAttribute("data-href");
          if (href) window.location.href = href;
        }
      });
    });
  }
})();
