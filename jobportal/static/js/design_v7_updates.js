/* ==========================================================================
   JobPortalSystem — Requested UI Updates Only (v2)
   1. Whole-number (step="1") spinner stepping on numeric inputs
   2. Hover & focus action hint tooltips (data-hint)
   3. Action pop-ups placed directly below action buttons (e.g. Screen
      application / Enter scores / Shortlist / Reject) with entrance/exit
      animation and a decreasing bottom countdown progress bar
   ========================================================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    initIntegerNumberInputs();
    initActionHints();
    initActionButtonPopups();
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
      { match: /^screen application$/i, hint: "Review applicant qualifications and run weighted screening." },
      { match: /^enter scores?$/i, hint: "Input or update weighted screening rubric scores." },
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
     3. Action Pop-ups Directly Below Action Buttons + Decreasing Progress Bar
     ------------------------------------------------------------------------ */
  function initActionButtonPopups() {
    var tracked = new WeakSet();

    // Locate the action button row (e.g. Screen application / Enter scores / Shortlist / Reject)
    function findActionButtonsAnchor() {
      var explicit = document.querySelector("[data-v7-popup-anchor], .page-actions, .header-actions, .action-buttons");
      if (explicit) return explicit;

      var actionPattern = /^(screen application|enter scores?|shortlist|schedule interview|reject|hire|edit job|close job)$/i;
      var controls = document.querySelectorAll("main button, main a, .content button, .content a, button, a.btn");
      for (var i = 0; i < controls.length; i++) {
        // Skip sidebar links
        if (controls[i].closest("aside, nav, .sidebar")) continue;
        var text = (controls[i].textContent || "").trim().replace(/\s+/g, " ");
        if (actionPattern.test(text)) {
          // Walk up to the row container holding the group of action buttons
          var parent = controls[i].parentElement;
          while (parent && parent !== document.body) {
            var siblingBtns = parent.querySelectorAll("button, a.btn, a[href]");
            if (siblingBtns.length >= 2) {
              // If parent sits inside a flex header row (title left, buttons right), insert after the header row
              var grandParent = parent.parentElement;
              if (grandParent) {
                var gpStyle = window.getComputedStyle(grandParent);
                if (gpStyle.display === "flex" && grandParent.children.length >= 2) {
                  return grandParent;
                }
              }
              return parent;
            }
            parent = parent.parentElement;
          }
          return controls[i].parentElement;
        }
      }
      return null;
    }

    function getOrCreatePopupSlot() {
      var existingSlot = document.querySelector(".v7-popup-slot");
      if (existingSlot) return existingSlot;

      var anchor = findActionButtonsAnchor();
      if (anchor && anchor.parentNode) {
        var slot = document.createElement("div");
        slot.className = "v7-popup-slot";
        slot.setAttribute("aria-live", "polite");
        anchor.insertAdjacentElement("afterend", slot);
        return slot;
      }

      var fallback = document.querySelector(".v7-toast-container");
      if (!fallback) {
        fallback = document.createElement("div");
        fallback.className = "v7-toast-container";
        fallback.setAttribute("aria-live", "polite");
        document.body.appendChild(fallback);
      }
      return fallback;
    }

    function dismissToast(el) {
      if (!el || el.classList.contains("v7-toast-is-dismissing")) return;
      el.classList.add("v7-toast-is-dismissing");
      window.setTimeout(function () {
        if (el && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      }, 250);
    }

    function attachProgressAndTimer(el) {
      if (!el || tracked.has(el)) return;
      if (el.id === "v7ConfirmBackdrop" || el.closest("#v7ConfirmBackdrop")) return;
      tracked.add(el);

      el.classList.add("v7-popup-card");

      var isError = el.classList.contains("alert-danger") ||
                    el.classList.contains("alert-error") ||
                    el.classList.contains("toast-error");
      var durationMs = isError ? 7000 : 4500;

      // Add decreasing bottom progress bar if not already present
      if (!el.querySelector(".v7-popup-progress")) {
        var progressWrap = document.createElement("div");
        progressWrap.className = "v7-popup-progress";
        progressWrap.setAttribute("aria-hidden", "true");

        var progressBar = document.createElement("div");
        progressBar.className = "v7-popup-progress__bar";
        progressBar.style.animationDuration = durationMs + "ms";

        progressWrap.appendChild(progressBar);
        el.appendChild(progressWrap);
      }

      var remaining = durationMs;
      var startedAt = Date.now();
      var timer = window.setTimeout(function () {
        dismissToast(el);
      }, remaining);

      el.addEventListener("mouseenter", function () {
        window.clearTimeout(timer);
        remaining = Math.max(400, remaining - (Date.now() - startedAt));
      });

      el.addEventListener("mouseleave", function () {
        startedAt = Date.now();
        timer = window.setTimeout(function () {
          dismissToast(el);
        }, remaining);
      });

      var closeBtns = el.querySelectorAll(".btn-close, .close, [data-dismiss], [data-bs-dismiss], button[aria-label*='Close' i]");
      closeBtns.forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.preventDefault();
          window.clearTimeout(timer);
          dismissToast(el);
        });
      });
    }

    function relocateAndEnhancePopups(root) {
      if (!root || !root.querySelectorAll) return;

      var candidates = root.querySelectorAll(
        ".toast, .v7-toast, .toast-container > *, .messages .alert, .flash-messages .alert, .messages > li, .messages > div, [role='status'], [role='alert']"
      );

      var slot = null;
      candidates.forEach(function (el) {
        if (el.id === "v7ConfirmBackdrop" || el.closest("#v7ConfirmBackdrop")) return;
        if (el.closest("aside, nav, .sidebar")) return;

        var text = (el.textContent || "").trim();
        if (!text) return;

        if (!slot) {
          slot = getOrCreatePopupSlot();
        }

        // Clear inline fixed top-right coordinates so it sits cleanly below the action buttons
        el.style.position = "relative";
        el.style.top = "auto";
        el.style.right = "auto";
        el.style.bottom = "auto";
        el.style.left = "auto";

        if (el.parentElement !== slot) {
          slot.appendChild(el);
        }

        attachProgressAndTimer(el);
      });
    }

    relocateAndEnhancePopups(document);

    if (typeof MutationObserver !== "undefined" && document.body) {
      var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (node) {
            if (node.nodeType === 1 && !node.classList.contains("v7-tooltip") && !node.classList.contains("v7-popup-slot")) {
              relocateAndEnhancePopups(node.parentElement || document);
            }
          });
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }
})();
