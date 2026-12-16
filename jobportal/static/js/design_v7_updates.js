/* ==========================================================================
   JobPortalSystem — Design v7 Sleek Interactive Controller (v3)
   1. Whole-number (step="1") spinner stepping on numeric inputs
   2. Hover & focus action hint tooltips (data-hint)
   3. Action pop-ups placed directly below action buttons + decreasing bar
   4. Role-scoped Esc key dismissal for open pop-ups, tooltips & modals
   5. Pink quick filters, left checkbox filtering and table sorting
   6. Score Tier Badges (Strong Match, Qualified, Needs Review)
   ========================================================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.body.classList.contains("v7-applicant-employer")) return;
    initIntegerNumberInputs();
    initActionHints();
    initActionButtonPopups();
    initEscapeKeyDismissal();
    initSleekFilters();
    initScoreTierBadges();
    initProfileReadiness();
  });

  /* ------------------------------------------------------------------------
     1. Whole-Number Spinner Stepping (step="1")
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
      { match: /^details$/i, hint: "Open full details, criteria, and workflow actions." },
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
      if (top < 8) top = rect.bottom + gap;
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
      if (target && target !== activeTarget) showTooltip(target);
    });

    document.addEventListener("mouseout", function (e) {
      if (!activeTarget) return;
      var related = e.relatedTarget ? e.relatedTarget.closest("[data-hint]") : null;
      if (related !== activeTarget) hideTooltip();
    });

    document.addEventListener("focusin", function (e) {
      var target = e.target.closest("[data-hint]");
      if (target) showTooltip(target);
    });

    document.addEventListener("focusout", hideTooltip);
    window.addEventListener("scroll", hideTooltip, true);
    window.addEventListener("resize", hideTooltip);
    window.v7HideTooltip = hideTooltip;
  }

  /* ------------------------------------------------------------------------
     3. Action Pop-ups Directly Below Action Buttons + Decreasing Progress Bar
     ------------------------------------------------------------------------ */
  function initActionButtonPopups() {
    var tracked = new WeakSet();

    function findActionButtonsAnchor() {
      var explicit = document.querySelector("[data-v7-popup-anchor], .page-actions, .header-actions, .action-buttons");
      if (explicit) return explicit;

      var actionPattern = /^(screen application|enter scores?|shortlist|schedule interview|reject|hire|edit job|close job)$/i;
      var controls = document.querySelectorAll("main button, main a, .content button, .content a, button, a.btn");
      for (var i = 0; i < controls.length; i++) {
        if (controls[i].closest("aside, nav, .sidebar, .v7-topbar")) continue;
        var text = (controls[i].textContent || "").trim().replace(/\s+/g, " ");
        if (actionPattern.test(text)) {
          var parent = controls[i].parentElement;
          while (parent && parent !== document.body) {
            var siblingBtns = parent.querySelectorAll("button, a.btn, a[href]");
            if (siblingBtns.length >= 2) {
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
        if (el && el.parentNode) el.parentNode.removeChild(el);
      }, 250);
    }

    window.v7DismissAllPopups = function () {
      document.querySelectorAll(".v7-popup-card").forEach(dismissToast);
    };

    function attachProgressAndTimer(el) {
      if (!el || tracked.has(el)) return;
      if (el.id === "v7ConfirmBackdrop" || el.closest("#v7ConfirmBackdrop")) return;
      tracked.add(el);

      el.classList.add("v7-popup-card");

      var isError = el.classList.contains("alert-danger") ||
                    el.classList.contains("alert-error") ||
                    el.classList.contains("toast-error");
      var durationMs = isError ? 7000 : 4500;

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
      var timer = window.setTimeout(function () { dismissToast(el); }, remaining);

      el.addEventListener("mouseenter", function () {
        window.clearTimeout(timer);
        remaining = Math.max(400, remaining - (Date.now() - startedAt));
      });

      el.addEventListener("mouseleave", function () {
        startedAt = Date.now();
        timer = window.setTimeout(function () { dismissToast(el); }, remaining);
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
        if (el.closest("aside, nav, .sidebar, .v7-topbar")) return;
        var text = (el.textContent || "").trim();
        if (!text) return;

        if (!slot) slot = getOrCreatePopupSlot();
        el.style.position = "relative";
        el.style.top = "auto";
        el.style.right = "auto";
        el.style.bottom = "auto";
        el.style.left = "auto";

        if (el.parentElement !== slot) slot.appendChild(el);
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

  /* ------------------------------------------------------------------------
     4. Role-scoped Esc Key Dismissal for Pop-ups, Tooltips & Modals
     ------------------------------------------------------------------------ */
  function initEscapeKeyDismissal() {
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (typeof window.v7HideTooltip === "function") window.v7HideTooltip();
      if (typeof window.v7DismissAllPopups === "function") window.v7DismissAllPopups();

      var confirmBackdrop = document.getElementById("v7ConfirmBackdrop");
      if (confirmBackdrop && confirmBackdrop.classList.contains("is-open")) {
        var cancelButton = document.getElementById("v7ConfirmCancel");
        if (cancelButton) cancelButton.click();
      }

      document.querySelectorAll(".v7-modal-backdrop.is-open, .modal.show").forEach(function (modal) {
        if (modal.id === "v7ConfirmBackdrop") return;
        modal.classList.remove("is-open", "show");
        modal.setAttribute("aria-hidden", "true");
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Quick-Filter + Left Checkbox Live Filtering and Sorting
     ------------------------------------------------------------------------ */
  function initSleekFilters() {
    var searchInput = document.querySelector("[data-v7-filter-search]");
    var locationSelect = document.querySelector("[data-v7-filter-location]");
    var categorySelect = document.querySelector("[data-v7-filter-category]");
    var typeSelect = document.querySelector("[data-v7-filter-type]");
    var rangeInput = document.querySelector("[data-v7-filter-range]");
    var rangeLabel = document.querySelector("[data-v7-filter-range-val]");
    var resetBtn = document.querySelector("[data-v7-filter-reset]");
    var checkboxes = document.querySelectorAll(".v7-filters-panel input[type='checkbox']");
    var countPill = document.querySelector("[data-v7-result-count]");

    if (rangeInput && rangeLabel) {
      rangeInput.addEventListener("input", function () {
        var val = Number(rangeInput.value || 0);
        rangeLabel.textContent = val > 0 ? ("Up to " + val.toLocaleString()) : "Any";
        applyFilters();
      });
    }

    function applyFilters() {
      var items = document.querySelectorAll("[data-v7-filter-item]");
      if (!items.length) return;

      var q = searchInput ? searchInput.value.trim().toLowerCase() : "";
      var loc = locationSelect ? locationSelect.value.trim().toLowerCase() : "";
      var cat = categorySelect ? categorySelect.value.trim().toLowerCase() : "";
      var empType = typeSelect ? typeSelect.value.trim().toLowerCase() : "";
      var maxVal = rangeInput ? Number(rangeInput.value || 0) : 0;

      // Group checked sidebar checkboxes by data-filter-group
      var groupedChecks = {};
      checkboxes.forEach(function (cb) {
        if (!cb.checked) return;
        var grp = cb.getAttribute("data-filter-group") || "default";
        if (!groupedChecks[grp]) groupedChecks[grp] = [];
        groupedChecks[grp].push(cb.value.trim().toLowerCase());
      });

      var visibleCount = 0;
      items.forEach(function (item) {
        var text = (item.textContent || "").toLowerCase();
        var itemLoc = (item.getAttribute("data-location") || text).toLowerCase();
        var itemCat = (item.getAttribute("data-category") || text).toLowerCase();
        var itemType = (item.getAttribute("data-type") || text).toLowerCase();
        var itemTier = (item.getAttribute("data-tier") || "").toLowerCase();
        var itemNum = Number(item.getAttribute("data-numeric-val") || 0);

        var match = true;
        if (q && text.indexOf(q) === -1) match = false;
        if (match && loc && itemLoc.indexOf(loc) === -1) match = false;
        if (match && cat && itemCat.indexOf(cat) === -1) match = false;
        if (match && empType && itemType.indexOf(empType) === -1) match = false;
        if (match && typeSelect && ["strong", "qualified", "review"].indexOf(empType) !== -1 &&
            itemTier.indexOf(empType) === -1) match = false;
        if (match && maxVal > 0 && itemNum > maxVal) match = false;

        if (match) {
          Object.keys(groupedChecks).forEach(function (grp) {
            var allowed = groupedChecks[grp];
            if (!allowed.length) return;
            var grpVal = (item.getAttribute("data-" + grp) || text).toLowerCase();
            var anyHit = allowed.some(function (v) {
              if (grp === "setup" && v === "on-site") {
                return !/remote|hybrid|flexible/.test(grpVal);
              }
              return grpVal.indexOf(v) !== -1;
            });
            if (!anyHit) match = false;
          });
        }

        item.style.display = match ? "" : "none";
        if (match) visibleCount++;
      });

      if (countPill) countPill.textContent = String(visibleCount);
    }

    [searchInput, locationSelect, categorySelect, typeSelect].forEach(function (ctrl) {
      if (!ctrl) return;
      ctrl.addEventListener("input", applyFilters);
      ctrl.addEventListener("change", applyFilters);
    });

    checkboxes.forEach(function (cb) {
      cb.addEventListener("change", applyFilters);
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (searchInput) searchInput.value = "";
        if (locationSelect) locationSelect.value = "";
        if (categorySelect) categorySelect.value = "";
        if (typeSelect) typeSelect.value = "";
        if (rangeInput) {
          rangeInput.value = "0";
          if (rangeLabel) rangeLabel.textContent = "Any";
        }
        checkboxes.forEach(function (cb) { cb.checked = false; });
        applyFilters();
      });
    }

    initSortControls();
  }

  function initSortControls() {
    function sortItems(items, key, direction, headerIndex) {
      if (!items.length) return;
      var parent = items[0].parentElement;
      if (!parent) return;

      items.sort(function (a, b) {
        var aValue;
        var bValue;
        if (headerIndex !== null) {
          var aCell = a.cells && a.cells[headerIndex];
          var bCell = b.cells && b.cells[headerIndex];
          aValue = aCell ? aCell.textContent.trim() : "";
          bValue = bCell ? bCell.textContent.trim() : "";
        } else if (key === "title") {
          aValue = a.getAttribute("data-title") || a.textContent;
          bValue = b.getAttribute("data-title") || b.textContent;
        } else if (key === "status") {
          aValue = a.getAttribute("data-status") || "";
          bValue = b.getAttribute("data-status") || "";
        } else if (key === "date") {
          aValue = a.getAttribute("data-date") || "";
          bValue = b.getAttribute("data-date") || "";
        } else {
          aValue = a.getAttribute("data-numeric-val") || "0";
          bValue = b.getAttribute("data-numeric-val") || "0";
        }

        var aNumber = Number(String(aValue).replace(/[^0-9.-]/g, ""));
        var bNumber = Number(String(bValue).replace(/[^0-9.-]/g, ""));
        var comparison;
        if (key === "date" || /date|applied|deadline|when/i.test(key)) {
          comparison = new Date(aValue).getTime() - new Date(bValue).getTime();
        } else if (key === "numeric" || /score|salary|number|total/i.test(key)) {
          comparison = aNumber - bNumber;
        } else {
          comparison = String(aValue).localeCompare(String(bValue), undefined, { numeric: true, sensitivity: "base" });
        }
        return direction === "desc" ? -comparison : comparison;
      });

      items.forEach(function (item) { parent.appendChild(item); });
    }

    document.querySelectorAll("[data-v7-sort-select]").forEach(function (select) {
      select.addEventListener("change", function () {
        var pieces = select.value.split("-");
        var key = pieces[0] === "salary" || pieces[0] === "score" ? "numeric" : pieces[0];
        var direction = pieces[1] || "asc";
        var items = Array.prototype.slice.call(document.querySelectorAll("[data-v7-filter-item]"));
        sortItems(items, key, direction, null);
      });
    });

    document.addEventListener("click", function (event) {
      var header = event.target.closest("th[data-sortable]");
      if (!header) return;
      var table = header.closest("table");
      var tbody = table && table.querySelector("tbody");
      if (!tbody) return;
      var headers = Array.prototype.slice.call(header.parentElement.children);
      var index = headers.indexOf(header);
      if (index < 0) return;

      var nextDirection = header.getAttribute("data-sort-dir") === "asc" ? "desc" : "asc";
      table.querySelectorAll("th[data-sortable]").forEach(function (other) {
        if (other !== header) {
          other.removeAttribute("data-sort-dir");
          other.removeAttribute("aria-sort");
        }
      });
      header.setAttribute("data-sort-dir", nextDirection);
      header.setAttribute("aria-sort", nextDirection === "asc" ? "ascending" : "descending");

      var rows = Array.prototype.slice.call(tbody.querySelectorAll("tr[data-v7-filter-item]"));
      sortItems(rows, header.textContent.trim(), nextDirection, index);
    });

    document.addEventListener("keydown", function (event) {
      var header = event.target.closest("th[data-sortable]");
      if (!header || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      header.click();
    });
  }

  /* ------------------------------------------------------------------------
     6. Score Tier Pills (Strong Match, Qualified, Needs Review)
     ------------------------------------------------------------------------ */
  function initScoreTierBadges() {
    document.querySelectorAll("[data-v7-score]").forEach(function (el) {
      if (el.querySelector(".v7-tier-pill")) return;
      var raw = parseFloat((el.getAttribute("data-v7-score") || el.textContent || "").replace(/[^0-9.]/g, ""));
      if (isNaN(raw)) return;

      var pill = document.createElement("span");
      pill.className = "v7-tier-pill";
      if (raw >= 80) {
        pill.classList.add("v7-tier-pill--strong");
        pill.textContent = "Strong Match";
      } else if (raw >= 60) {
        pill.classList.add("v7-tier-pill--qualified");
        pill.textContent = "Qualified";
      } else {
        pill.classList.add("v7-tier-pill--review");
        pill.textContent = "Needs Review";
      }
      el.setAttribute("data-tier", raw >= 80 ? "strong" : raw >= 60 ? "qualified" : "review");
      el.appendChild(pill);
    });
  }

  function initProfileReadiness() {
    document.querySelectorAll("[data-v7-readiness]").forEach(function (card) {
      var items = card.querySelectorAll("[data-v7-ready]");
      if (!items.length) return;
      var complete = 0;
      items.forEach(function (item) {
        if (item.getAttribute("data-v7-ready") === "true") complete++;
      });
      var percent = Math.round(complete * 100 / items.length);
      var label = card.querySelector("[data-v7-readiness-percent]");
      var bar = card.querySelector("[role='progressbar']");
      var fill = card.querySelector("[data-v7-readiness-fill]");
      if (label) label.textContent = percent + "% Complete";
      if (bar) bar.setAttribute("aria-valuenow", String(percent));
      if (fill) fill.style.width = percent + "%";
    });
  }
})();
