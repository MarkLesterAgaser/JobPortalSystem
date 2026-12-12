/* ==========================================================================
   JobPortalSystem — Requested UI Updates Only
   1. Whole-number (step="1") spinner stepping on numeric inputs
   2. Hover & focus action hint tooltips (data-hint)
   3. Non-obstructing bottom-right auto-dismissing pop-ups / flash toasts
   ========================================================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    initIntegerNumberInputs();
    initActionHints();
    initNonBlockingPopups();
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
     2. Hover / Focus Action Hint Tooltips (data-hint)
     ------------------------------------------------------------------------ */
  function initActionHints() {
    var titled = document.querySelectorAll("a[title], button[title], input[title], select[title], [role='button'][title], .kpi-card[title]");
    titled.forEach(function (el) {
      var t = (el.getAttribute("title") || "").trim();
      if (t && !el.hasAttribute("data-hint")) {
        el.setAttribute("data-hint", t);
      }
      el.removeAttribute("title");
    });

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

  /* ------------------------------------------------------------------------
     3. Non-Obstructing Auto-Dismissing Pop-ups / Flash Message Toasts
     ------------------------------------------------------------------------ */
  function initNonBlockingPopups() {
    var tracked = new WeakSet();

    function dismissToast(el) {
      if (!el || el.classList.contains("v7-toast-is-dismissing")) return;
      el.classList.add("v7-toast-is-dismissing");
      window.setTimeout(function () {
        if (el && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      }, 260);
    }

    function bindToast(el) {
      if (!el || tracked.has(el)) return;
      if (el.id === "v7ConfirmBackdrop" || el.closest("#v7ConfirmBackdrop")) return;
      tracked.add(el);

      var delay = 4000;

      var timer = window.setTimeout(function () {
        dismissToast(el);
      }, delay);

      el.addEventListener("mouseenter", function () {
        window.clearTimeout(timer);
      });

      el.addEventListener("mouseleave", function () {
        timer = window.setTimeout(function () {
          dismissToast(el);
        }, 2000);
      });

      var closeBtns = el.querySelectorAll(".btn-close, .close, [data-dismiss], [data-bs-dismiss], button[aria-label*='Close' i]");
      closeBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          window.clearTimeout(timer);
          dismissToast(el);
        });
      });
    }

    function scanPopups(root) {
      if (!root || !root.querySelectorAll) return;

      var wrappers = root.querySelectorAll(".toast-container, .messages, .flash-messages, [data-toast-container]");
      wrappers.forEach(function (wrap) {
        var style = window.getComputedStyle(wrap);
        if (style.position === "fixed" || style.position === "absolute") {
          wrap.classList.add("v7-toast-container");
        }
      });

      var candidates = root.querySelectorAll(".toast, .v7-toast, .toast-container > *, .messages .alert, .flash-messages .alert, [role='status'], [role='alert']");
      candidates.forEach(function (el) {
        if (el.id === "v7ConfirmBackdrop" || el.closest("#v7ConfirmBackdrop")) return;
        var style = window.getComputedStyle(el);
        var parentStyle = el.parentElement ? window.getComputedStyle(el.parentElement) : null;
        var isFloating = (style.position === "fixed" || style.position === "absolute") ||
                         (parentStyle && (parentStyle.position === "fixed" || parentStyle.position === "absolute"));

        if (isFloating) {
          if (style.position === "fixed" || style.position === "absolute") {
            el.style.top = "auto";
            el.style.bottom = "1.25rem";
            el.style.right = "1.25rem";
            el.style.left = "auto";
          }
          bindToast(el);
        }
      });
    }

    scanPopups(document);

    if (typeof MutationObserver !== "undefined" && document.body) {
      var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) {
              scanPopups(node.parentElement || document);
            }
          });
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }
})();
