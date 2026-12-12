/* ==========================================================================
   JobPortalSystem — Design v7 Interactive Controller
   1. Reusable confirmation modals (replacing window.confirm)
   2. Clickable KPI cards
   3. Whole-number (step="1") spinner normalization on numeric inputs
   4. Accessible hover & focus action hint tooltips (data-hint)
   ========================================================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    initIntegerNumberInputs();
    initConfirmationModal();
    initClickableKpiCards();
    initActionHints();
  });

  /* ------------------------------------------------------------------------
     1. Ensure numeric spinner arrows step by 1 instead of 0.01 decimals
     ------------------------------------------------------------------------ */
  function initIntegerNumberInputs() {
    var numberInputs = document.querySelectorAll('input[type="number"]');
    numberInputs.forEach(function (input) {
      if (input.hasAttribute("data-allow-decimal")) return;

      var step = (input.getAttribute("step") || "").trim().toLowerCase();
      if (!step || step === "any" || step === "0.01" || step === "0.1" || step === "0.001") {
        input.setAttribute("step", "1");
      }
      if (!input.hasAttribute("inputmode")) {
        input.setAttribute("inputmode", "numeric");
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Reusable Custom Confirmation Modal
     ------------------------------------------------------------------------ */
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

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-confirm]");
      if (!trigger || trigger.tagName === "FORM") return;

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

    document.addEventListener("submit", function (e) {
      var form = e.target;
      if (!form || !form.hasAttribute("data-confirm")) return;

      if (form.dataset.v7Confirmed === "true") {
        delete form.dataset.v7Confirmed;
        return;
      }

      e.preventDefault();
      e.stopImmediatePropagation();

      openModal({
        title: form.getAttribute("data-confirm-title") || "Confirm Action",
        message: form.getAttribute("data-confirm"),
        confirmText: form.getAttribute("data-confirm-ok") || "Confirm",
        variant: form.getAttribute("data-confirm-variant") || "primary",
        onConfirm: function () {
          form.dataset.v7Confirmed = "true";
          form.submit();
        }
      });
    }, true);
  }

  /* ------------------------------------------------------------------------
     3. Clickable Dashboard KPI Cards
     ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
     4. Hover / Focus Action Hint Tooltips
     ------------------------------------------------------------------------ */
  function initActionHints() {
    // Upgrade native title attributes on interactive controls into data-hint
    var titled = document.querySelectorAll("a[title], button[title], input[title], select[title], [role='button'][title], .kpi-card[title]");
    titled.forEach(function (el) {
      var t = (el.getAttribute("title") || "").trim();
      if (t && !el.hasAttribute("data-hint")) {
        el.setAttribute("data-hint", t);
      }
      el.removeAttribute("title");
    });

    // Provide helpful default action hints for common buttons/links missing data-hint
    var fallbackMap = [
      { match: /^save scores?$/i, hint: "Save these weighted screening scores and recalculate the applicant's total." },
      { match: /^cancel$/i, hint: "Discard unsaved changes and return to the previous view." },
      { match: /^details$/i, hint: "Open full job requirements, salary details, and application options." },
      { match: /^apply( now)?$/i, hint: "Submit an application for this position." },
      { match: /^shortlist$/i, hint: "Advance this applicant to the shortlisted stage." },
      { match: /^schedule interview$/i, hint: "Set an interview date, time, and format for this applicant." },
      { match: /^reject$/i, hint: "Decline this application and update its status to Rejected." },
      { match: /^hire$/i, hint: "Finalize hiring and mark this applicant as Hired." },
      { match: /^admin panel$/i, hint: "Open the Django administration interface for system records." },
      { match: /^change password$/i, hint: "Update your account login password." },
      { match: /^log out$/i, hint: "Sign out of your current session." }
    ];

    var clickables = document.querySelectorAll("button, a.btn, a.btn-next-step, a.job-card-v7__btn, input[type='submit']");
    clickables.forEach(function (el) {
      if (el.hasAttribute("data-hint")) return;
      var label = (el.textContent || el.value || "").trim().replace(/\s+/g, " ");
      if (!label) return;
      for (var i = 0; i < fallbackMap.length; i++) {
        if (fallbackMap[i].match.test(label)) {
          el.setAttribute("data-hint", fallbackMap[i].hint);
          break;
        }
      }
    });

    var tooltip = document.createElement("div");
    tooltip.className = "v7-tooltip";
    tooltip.setAttribute("role", "tooltip");
    document.body.appendChild(tooltip);

    var activeTarget = null;

    function positionTooltip(target) {
      var rect = target.getBoundingClientRect();
      var tipRect = tooltip.getBoundingClientRect();
      var gap = 8;

      var top = rect.top - tipRect.height - gap;
      if (top < 8) {
        top = rect.bottom + gap;
      }

      var left = rect.left + (rect.width / 2) - (tipRect.width / 2);
      var maxLeft = window.innerWidth - tipRect.width - 10;
      left = Math.max(10, Math.min(left, maxLeft));

      tooltip.style.top = Math.round(top) + "px";
      tooltip.style.left = Math.round(left) + "px";
    }

    function showTooltip(target) {
      var text = (target.getAttribute("data-hint") || "").trim();
      if (!text) return;
      activeTarget = target;
      tooltip.textContent = text;
      tooltip.classList.add("is-visible");
      positionTooltip(target);
    }

    function hideTooltip() {
      activeTarget = null;
      tooltip.classList.remove("is-visible");
    }

    document.addEventListener("mouseover", function (e) {
      var target = e.target.closest("[data-hint]");
      if (!target) return;
      if (target !== activeTarget) {
        showTooltip(target);
      }
    });

    document.addEventListener("mouseout", function (e) {
      if (!activeTarget) return;
      var related = e.relatedTarget ? e.relatedTarget.closest("[data-hint]") : null;
      if (related !== activeTarget) {
        hideTooltip();
      }
    });

    document.addEventListener("focusin", function (e) {
      var target = e.target.closest("[data-hint]");
      if (target) showTooltip(target);
    });

    document.addEventListener("focusout", function () {
      hideTooltip();
    });

    window.addEventListener("scroll", hideTooltip, true);
    window.addEventListener("resize", hideTooltip);
  }
})();
