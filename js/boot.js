"use strict";

    const t = PlanCheckI18n.t;
    PlanCheckI18n.translateDocument(document);
      document.querySelector("#measurement-page .intro")?.setAttribute("data-title", t("Nové měření"));
    window.electronAPI?.setLanguage?.(PlanCheckI18n.language);

    const LANGUAGE_DRAFT_KEY = "plancheck-language-draft";
    let isSwitchingLanguage = false;
    {
      const wrap = document.querySelector(".lang-menu-wrap");
      const button = document.querySelector("#toggle-language");
      const menu = document.querySelector("#language-menu");
      const currentLang = PlanCheckI18n.language;
      const codeEl = button.querySelector(".lang-code-label") || button.querySelector("span");
      if (codeEl) {
        codeEl.textContent = currentLang.toUpperCase();
      }
      const label = t("Vybrat jazyk");
      button.title = label;
      button.setAttribute("aria-label", label);

      const closeMenu = (restoreFocus = false) => {
        if (!menu || menu.hidden) return;
        menu.hidden = true;
        button.setAttribute("aria-expanded", "false");
        if (restoreFocus) button.focus();
      };

      const switchLanguageTo = (targetLang) => {
        closeMenu();
        if (!targetLang || targetLang === PlanCheckI18n.language) {
          return;
        }
        const activePage = !document.querySelector("#settings-page").hidden
          ? "settings"
          : !document.querySelector("#history-page").hidden
            ? "history"
            : "measurement";
        const activeSettingsTab = document.querySelector('[data-settings-tab][aria-pressed="true"]')?.dataset.settingsTab || "parts";
        const activeHistoryTab = document.querySelector('[data-history-tab][aria-pressed="true"]')?.dataset.historyTab || "list";
        // Rozepsané měření i aktuální stránka se při přepnutí jazyka zachovají.
        sessionStorage.setItem(LANGUAGE_DRAFT_KEY, JSON.stringify({
          page: activePage,
          settingsTab: activeSettingsTab,
          historyTab: activeHistoryTab,
          settingsUnlocked: typeof settingsUnlocked === "boolean" ? settingsUnlocked : false,
          operator: document.querySelector("#operator").value,
          serialNumber: document.querySelector("#serial-number").value,
          values: [...document.querySelectorAll('#measurements [name^="value-"]')].map((input) => input.value)
        }));
        PlanCheckI18n.setLanguage(targetLang);
        isSwitchingLanguage = true;
        window.location.reload();
      };

      if (menu) {
        menu.querySelectorAll(".lang-option").forEach((option) => {
          option.setAttribute("aria-checked", String(option.dataset.lang === currentLang));
          option.addEventListener("click", () => switchLanguageTo(option.dataset.lang));
        });
      }

      button.addEventListener("click", (event) => {
        event.stopPropagation();
        if (!menu) return;
        const willOpen = menu.hidden;
        menu.hidden = !willOpen;
        button.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) {
          const activeOption = menu.querySelector('.lang-option[aria-checked="true"]') || menu.querySelector(".lang-option");
          activeOption?.focus();
        }
      });

      document.addEventListener("click", (event) => {
        if (menu && !menu.hidden && wrap && !wrap.contains(event.target)) {
          closeMenu();
        }
      });

      document.addEventListener("keydown", (event) => {
        if (!menu || menu.hidden) return;
        if (event.key === "Escape") {
          event.preventDefault();
          closeMenu(true);
          return;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
          const items = [...menu.querySelectorAll(".lang-option")];
          if (items.length === 0) return;
          event.preventDefault();
          const currentIndex = items.indexOf(document.activeElement);
          let nextIndex = 0;
          if (event.key === "ArrowDown") {
            nextIndex = currentIndex >= 0 ? (currentIndex + 1) % items.length : 0;
          } else if (event.key === "ArrowUp") {
            nextIndex = currentIndex >= 0 ? (currentIndex - 1 + items.length) % items.length : items.length - 1;
          } else if (event.key === "End") {
            nextIndex = items.length - 1;
          }
          items[nextIndex]?.focus();
        }
      });
    }

    function restoreLanguageDraft() {
      const stored = sessionStorage.getItem(LANGUAGE_DRAFT_KEY);
      sessionStorage.removeItem(LANGUAGE_DRAFT_KEY);
      if (!stored) {
        return false;
      }
      try {
        const draft = JSON.parse(stored);
        if (draft.settingsUnlocked === true) {
          settingsUnlocked = true;
        }
        const operatorSelect = document.querySelector("#operator");
        if ([...operatorSelect.options].some((option) => option.value === draft.operator)) {
          operatorSelect.value = draft.operator;
        }
        document.querySelector("#serial-number").value = draft.serialNumber ?? "";
        document.querySelectorAll('#measurements [name^="value-"]').forEach((input, index) => {
          input.value = draft.values?.[index] ?? "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
        document.querySelector("#serial-number").dispatchEvent(new Event("input", { bubbles: true }));
        if (draft.page && typeof setPage === "function" && draft.page !== "measurement") {
          setPage(draft.page);
          if (draft.page === "settings" && draft.settingsTab && typeof showSettingsTab === "function") {
            showSettingsTab(draft.settingsTab);
          } else if (draft.page === "history" && draft.historyTab) {
            document.querySelector(`[data-history-tab="${draft.historyTab}"]`)?.click();
          }
        }
        return true;
      } catch {
        // Poškozený koncept se ignoruje.
        return false;
      }
    }

    const modalTriggerMap = new WeakMap();
    const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

    function getOpenAppModals() {
      return [...document.querySelectorAll(".preview-modal")].filter((modal) => !modal.hidden);
    }

    function openAppModal(modal, initialFocus = null) {
      if (!modal) return;
      if (modal.hidden && document.activeElement && document.activeElement !== document.body) {
        modalTriggerMap.set(modal, document.activeElement);
      }
      modal.hidden = false;
      const target = initialFocus || modal.querySelector(FOCUSABLE_SELECTOR);
      if (target && typeof target.focus === "function") {
        target.focus();
      }
    }

    function closeAppModal(modal) {
      if (!modal || modal.hidden) return;
      modal.hidden = true;
      if (modal.id === "first-run-modal") {
        try {
          localStorage.setItem("plancheck-setup-completed", "1");
        } catch {
          // Ignorujeme nedostupné úložiště.
        }
      }
      const trigger = modalTriggerMap.get(modal);
      modalTriggerMap.delete(modal);
      if (trigger && trigger.isConnected && typeof trigger.focus === "function") {
        trigger.focus();
      }
    }

    document.addEventListener("keydown", (event) => {
      const openModals = getOpenAppModals();
      if (openModals.length === 0) return;
      const activeModal = openModals[openModals.length - 1];
      if (event.key === "Escape") {
        event.preventDefault();
        const closeButton = activeModal.querySelector(".preview-dialog-header button");
        if (closeButton) {
          closeButton.click();
        } else {
          closeAppModal(activeModal);
        }
        return;
      }
      if (event.key === "Tab") {
        const focusable = [...activeModal.querySelectorAll(FOCUSABLE_SELECTOR)]
          .filter((el) => !el.hidden && el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    document.addEventListener("click", (event) => {
      if (event.target.classList?.contains("preview-modal") && !event.target.hidden) {
        const closeButton = event.target.querySelector(".preview-dialog-header button");
        if (closeButton) {
          closeButton.click();
        } else {
          closeAppModal(event.target);
        }
      }
    });

    const form = document.querySelector("#measurement-form");
    const measurements = document.querySelector("#measurements");
    const status = document.querySelector("#status");
    const measurementHint = document.querySelector("#measurement-hint");
    const settingsStatus = document.querySelector("#settings-status");
    const backupStatus = document.querySelector("#backup-status");
    const operatorsStatus = document.querySelector("#operators-status");
    const settingsList = document.querySelector("#settings-list");
    const partsStatus = document.querySelector("#parts-status");
    const characteristicsStatus = document.querySelector("#characteristics-status");
    const APP_VERSION = "3.1.0";
    document.querySelector("#about-version").textContent = APP_VERSION;
    const footerVersion = document.querySelector("#footer-version");
    if (footerVersion) footerVersion.textContent = APP_VERSION;

    let settingsToastTimeout;
    let settingsUndoAction = null;
    let settingsToastDelay = 3200;
    function hideSettingsSaveToast() {
      const toast = document.querySelector("#settings-save-toast");
      const undoButton = document.querySelector("#settings-save-toast-undo");
      window.clearTimeout(settingsToastTimeout);
      toast.className = "settings-save-toast";
      undoButton.hidden = true;
      settingsUndoAction = null;
    }

    function scheduleSettingsToastHide(delay = settingsToastDelay) {
      window.clearTimeout(settingsToastTimeout);
      settingsToastTimeout = window.setTimeout(hideSettingsSaveToast, delay);
    }

    function showSettingsSaveToast(message, error = false, undoAction = null) {
      const toast = document.querySelector("#settings-save-toast");
      const toastMessage = document.querySelector("#settings-save-toast-message");
      const undoButton = document.querySelector("#settings-save-toast-undo");
      window.clearTimeout(settingsToastTimeout);
      toastMessage.textContent = message;
      toast.className = `settings-save-toast visible${error ? " error" : ""}`;
      settingsUndoAction = undoAction;
      const hasUndo = typeof undoAction === "function";
      undoButton.hidden = !hasUndo;
      settingsToastDelay = hasUndo ? 7000 : 3200;
      scheduleSettingsToastHide(settingsToastDelay);
    }

    const settingsToastElement = document.querySelector("#settings-save-toast");
    settingsToastElement.addEventListener("mouseenter", () => window.clearTimeout(settingsToastTimeout));
    settingsToastElement.addEventListener("focusin", () => window.clearTimeout(settingsToastTimeout));
    settingsToastElement.addEventListener("mouseleave", () => {
      if (settingsToastElement.classList.contains("visible")) {
        scheduleSettingsToastHide(2500);
      }
    });
    settingsToastElement.addEventListener("focusout", () => {
      if (settingsToastElement.classList.contains("visible") && !settingsToastElement.contains(document.activeElement)) {
        scheduleSettingsToastHide(2500);
      }
    });

    document.querySelector("#settings-save-toast-undo").addEventListener("click", () => {
      if (typeof settingsUndoAction !== "function") {
        return;
      }
      const undo = settingsUndoAction;
      hideSettingsSaveToast();
      try {
        undo();
      } catch (error) {
        showSettingsSaveToast(t("Vrácení změny se nepodařilo: {0}", error.message), true);
      }
    });

    const THEME_STORAGE_KEY = "plancheck-theme";
    const LEGACY_THEME_STORAGE_KEY = "schlote-theme";

    function loadSavedTheme() {
      try {
        const current = localStorage.getItem(THEME_STORAGE_KEY);
        if (current === "dark" || current === "light") {
          return current;
        }
        const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
        if (legacy === "dark" || legacy === "light") {
          localStorage.setItem(THEME_STORAGE_KEY, legacy);
          localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
          return legacy;
        }
      } catch {
        // Ignorujeme nedostupné úložiště.
      }
      return "light";
    }

    function applyTheme(theme) {
      const dark = theme === "dark";
      const mode = dark ? "dark" : "light";
      document.body.dataset.theme = mode;
      if (document.documentElement?.dataset) {
        document.documentElement.dataset.theme = mode;
      }
      const button = document.querySelector("#toggle-theme");
      button.setAttribute("aria-pressed", String(dark));
      const label = dark ? t("Světlý režim") : t("Tmavý režim");
      button.querySelector("span").textContent = label;
      button.setAttribute("aria-label", label);
      button.title = label;
      const iconSvg = button.querySelector("#theme-icon");
      if (iconSvg && typeof document.createElementNS === "function") {
        const NS = "http://www.w3.org/2000/svg";
        iconSvg.replaceChildren();
        if (dark) {
          const circle = document.createElementNS(NS, "circle");
          circle.setAttribute("cx", "12");
          circle.setAttribute("cy", "12");
          circle.setAttribute("r", "4");
          const rays = document.createElementNS(NS, "path");
          rays.setAttribute("d", "M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4");
          iconSvg.append(circle, rays);
        } else {
          const moon = document.createElementNS(NS, "path");
          moon.setAttribute("d", "M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z");
          iconSvg.append(moon);
        }
      }
      document.querySelectorAll("[data-theme-choice]").forEach((choiceBtn) => {
        choiceBtn.setAttribute("aria-pressed", String(choiceBtn.dataset.themeChoice === mode));
      });
      try {
        localStorage.setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // Uložení motivu může selhat při plném nebo blokovaném úložišti.
      }
      window.electronAPI?.setUiPrefs?.({ theme: mode });
      if (typeof redrawActiveAnalysisChart === "function") {
        redrawActiveAnalysisChart();
      }
    }

    const PALETTE_STORAGE_KEY = "plancheck-palette";
    const SUPPORTED_PALETTES = ["teal", "steel", "indigo", "amber", "emerald"];

    function loadSavedPalette() {
      try {
        const stored = localStorage.getItem(PALETTE_STORAGE_KEY);
        if (SUPPORTED_PALETTES.includes(stored)) {
          return stored;
        }
      } catch {
        // Ignorujeme nedostupné úložiště.
      }
      return "teal";
    }

    function applyPalette(palette, persist = true) {
      const resolved = SUPPORTED_PALETTES.includes(palette) ? palette : "teal";
      document.body.dataset.palette = resolved;
      if (document.documentElement?.dataset) {
        document.documentElement.dataset.palette = resolved;
      }
      document.querySelectorAll(".palette-card[data-palette]").forEach((card) => {
        card.setAttribute("aria-pressed", String(card.dataset.palette === resolved));
      });
      if (persist) {
        try {
          localStorage.setItem(PALETTE_STORAGE_KEY, resolved);
        } catch {
          // Ignorujeme nedostupné úložiště.
        }
      }
      window.electronAPI?.setUiPrefs?.({ palette: resolved });
      if (typeof redrawActiveAnalysisChart === "function") {
        redrawActiveAnalysisChart();
      }
    }

    applyTheme(loadSavedTheme());
    applyPalette(loadSavedPalette(), false);
    window.electronAPI?.setUiPrefs?.({
      language: PlanCheckI18n.language,
      theme: loadSavedTheme(),
      palette: loadSavedPalette()
    });

    document.querySelectorAll(".palette-card[data-palette]").forEach((card) => {
      card.addEventListener("click", () => {
        applyPalette(card.dataset.palette);
        showSettingsSaveToast(t("Barevná paleta byla změněna."));
      });
    });

    document.querySelectorAll("[data-theme-choice]").forEach((choiceBtn) => {
      choiceBtn.addEventListener("click", () => {
        const nextTheme = choiceBtn.dataset.themeChoice === "dark" ? "dark" : "light";
        applyTheme(nextTheme);
        showSettingsSaveToast(nextTheme === "dark"
          ? t("Tmavý režim byl zapnut.")
          : t("Světlý režim byl zapnut."));
      });
    });
    const directoryStatus = document.querySelector("#directory-status");
    const pdfDirectoryStatus = document.querySelector("#pdf-directory-status");
    const measurementPage = document.querySelector("#measurement-page");
    const touchModeButton = document.querySelector("#toggle-touch-mode");
    const touchModeStatus = document.querySelector("#touch-mode-status");
    const TOUCH_MODE_STORAGE_KEY = "plancheck-touch-mode";
    const touchKeypad = document.querySelector("#touch-keypad");
    const keypadFieldTitle = document.querySelector("#keypad-field-title");
    const keypadFieldTolerance = document.querySelector("#keypad-field-tolerance");
    const keypadFieldValue = document.querySelector("#keypad-field-value");
    const keypadFieldBadge = document.querySelector("#keypad-field-badge");
    let keypadTargetInput = null;

    function syncKeypadHeader() {
      if (!keypadTargetInput || !keypadTargetInput.isConnected) return;
      const card = keypadTargetInput.closest?.(".measurement");
      const titleEl = card?.querySelector(".measurement-title");
      const tolEl = card?.querySelector(".measurement-tolerance-pill");
      const statusEl = card?.querySelector(".tolerance-status");
      if (keypadFieldTitle) {
        const idx = titleEl?.querySelector(".measurement-index")?.textContent?.trim() || "";
        const rawText = titleEl ? titleEl.textContent.trim() : "";
        const namePart = idx && rawText.startsWith(idx) ? rawText.slice(idx.length).trim() : rawText;
        keypadFieldTitle.textContent = idx && namePart ? `${idx} – ${namePart}` : rawText;
      }
      if (keypadFieldTolerance) {
        keypadFieldTolerance.textContent = tolEl ? tolEl.textContent.trim() : "";
      }
      if (keypadFieldValue) {
        keypadFieldValue.textContent = keypadTargetInput.value || "—";
      }
      if (keypadFieldBadge) {
        const isPass = statusEl?.classList.contains("pass");
        const isFail = statusEl?.classList.contains("fail");
        keypadFieldBadge.textContent = isPass ? "✓ OK" : (isFail ? "✕ NOK" : "");
        keypadFieldBadge.className = `keypad-live-badge${isPass ? " pass" : (isFail ? " fail" : "")}`;
      }
    }

    function updateKeypadVisibility() {
      const touchOn = measurementPage.dataset.touchMode === "on";
      if (typeof measurements !== "undefined" && measurements?.querySelectorAll) {
        measurements.querySelectorAll(".measurement.is-keypad-active").forEach((el) => el.classList.remove("is-keypad-active"));
      }
      if (!touchOn || !keypadTargetInput || !keypadTargetInput.isConnected) {
        touchKeypad.hidden = true;
        keypadTargetInput = null;
        measurementPage.classList?.remove("keypad-open");
        return;
      }
      touchKeypad.hidden = false;
      measurementPage.classList?.add("keypad-open");
      const activeCard = keypadTargetInput.closest?.(".measurement");
      if (activeCard) {
        activeCard.classList.add("is-keypad-active");
        if (typeof activeCard.scrollIntoView === "function") {
          activeCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
      syncKeypadHeader();
    }

    function setTouchMode(enabled, persist = true) {
      if (persist) {
        try {
          localStorage.setItem(TOUCH_MODE_STORAGE_KEY, enabled ? "on" : "off");
        } catch (error) {
          touchModeStatus.textContent = t("Dotykový režim se nepodařilo uložit: {0}", error.message);
          touchModeStatus.hidden = false;
          return;
        }
      }
      touchModeStatus.hidden = true;
      measurementPage.dataset.touchMode = enabled ? "on" : "off";
      if (typeof document !== "undefined" && document.body?.dataset) {
        document.body.dataset.touchMode = enabled ? "on" : "off";
      }
      touchModeButton.setAttribute("aria-pressed", String(enabled));
      touchModeButton.querySelector("span").textContent = enabled ? t("Zapnuto") : t("Vypnuto");
      if (typeof measurements !== "undefined" && measurements?.querySelectorAll) {
        measurements.querySelectorAll('input[name^="value-"]').forEach((input) => {
          input.inputMode = enabled ? "none" : "decimal";
        });
      }
      if (typeof updateKeypadVisibility === "function") {
        updateKeypadVisibility();
      }
    }

    setTouchMode(localStorage.getItem(TOUCH_MODE_STORAGE_KEY) === "on", false);
    touchModeButton.addEventListener("click", () => setTouchMode(measurementPage.dataset.touchMode !== "on"));

    function moveMeasurementField(currentInput, delta) {
      const valueInputs = Array.from(measurements.querySelectorAll('[name^="value-"]'));
      const currentPosition = valueInputs.indexOf(currentInput);
      const nextPosition = currentPosition + delta;
      if (currentPosition >= 0 && nextPosition >= 0 && nextPosition < valueInputs.length) {
        const nextField = valueInputs[nextPosition];
        if (nextField.tagName === "SELECT") {
          keypadTargetInput = null;
          updateKeypadVisibility();
          const card = nextField.closest?.(".measurement");
          const okBtn = card?.querySelector(".binary-choice-ok");
          if (typeof card?.scrollIntoView === "function") {
            card.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
          okBtn?.focus();
          return true;
        }
        nextField.focus();
        return true;
      }
      return false;
    }

    function handleKeypadInput(key) {
      if (!keypadTargetInput) return;
      if (key === "close") {
        const input = keypadTargetInput;
        keypadTargetInput = null;
        updateKeypadVisibility();
        input.blur();
        return;
      }
      if (key === "prev") {
        if (!moveMeasurementField(keypadTargetInput, -1)) {
          keypadTargetInput.focus();
        }
        return;
      }
      if (key === "enter") {
        if (!moveMeasurementField(keypadTargetInput, 1)) {
          keypadTargetInput = null;
          updateKeypadVisibility();
          form.querySelector('button[type="submit"]')?.focus();
        }
        return;
      }
      const value = keypadTargetInput.value;
      const start = typeof keypadTargetInput.selectionStart === "number" ? keypadTargetInput.selectionStart : value.length;
      const end = typeof keypadTargetInput.selectionEnd === "number" ? keypadTargetInput.selectionEnd : value.length;
      let nextValue = value;
      let nextCursor = end;
      if (key === "backspace") {
        if (start !== end) {
          nextValue = value.slice(0, start) + value.slice(end);
          nextCursor = start;
        } else if (start > 0) {
          nextValue = value.slice(0, start - 1) + value.slice(start);
          nextCursor = start - 1;
        }
      } else if (key === "clear") {
        nextValue = "";
        nextCursor = 0;
      } else if (key === "sign") {
        if (value.startsWith("-")) {
          nextValue = value.slice(1);
          nextCursor = Math.max(0, start - 1);
        } else if (value.startsWith("+")) {
          nextValue = `-${value.slice(1)}`;
          nextCursor = start;
        } else {
          nextValue = `-${value}`;
          nextCursor = start + 1;
        }
      } else if (key === "," || key === ".") {
        const decimalSep = PlanCheckI18n.language === "en" ? "." : ",";
        const remaining = value.slice(0, start) + value.slice(end);
        if (/[,.]/.test(remaining)) {
          keypadTargetInput.focus();
          return;
        }
        nextValue = value.slice(0, start) + decimalSep + value.slice(end);
        nextCursor = start + 1;
      } else {
        nextValue = value.slice(0, start) + key + value.slice(end);
        nextCursor = start + key.length;
      }
      keypadTargetInput.value = nextValue;
      keypadTargetInput.dispatchEvent(new Event("input", { bubbles: true }));
      syncKeypadHeader();
      keypadTargetInput.focus();
      try {
        keypadTargetInput.setSelectionRange(nextCursor, nextCursor);
      } catch {
        // Některé typy vstupů nepodporují setSelectionRange.
      }
    }

    const keypadDecimalBtn = touchKeypad?.querySelector('.keypad-key[data-key=","]');
    if (keypadDecimalBtn && PlanCheckI18n.language === "en") {
      keypadDecimalBtn.textContent = ".";
      keypadDecimalBtn.setAttribute("aria-label", t("Desetinná tečka"));
    }

    let pressingKeypad = false;
    touchKeypad.addEventListener("pointerdown", () => {
      pressingKeypad = true;
    });
    window.addEventListener("pointerup", () => {
      pressingKeypad = false;
    });
    window.addEventListener("pointercancel", () => {
      pressingKeypad = false;
    });
    touchKeypad.addEventListener("mousedown", (event) => {
      // Klepnutí do okraje klávesnice nesmí vzít fokus aktivnímu vstupu.
      event.preventDefault();
    });

    touchKeypad.addEventListener("click", (event) => {
      const keyButton = event.target.closest(".keypad-key");
      if (!keyButton) return;
      event.preventDefault();
      handleKeypadInput(keyButton.dataset.key);
    });

    measurements.addEventListener("input", (event) => {
      if (event.target === keypadTargetInput) {
        syncKeypadHeader();
      }
    });

    measurements.addEventListener("focusin", (event) => {
      if (event.target.matches('[name^="value-"]') && event.target.tagName === "INPUT") {
        keypadTargetInput = event.target;
        updateKeypadVisibility();
      }
    });

    measurements.addEventListener("focusout", (event) => {
      if (event.target === keypadTargetInput) {
        setTimeout(() => {
          if (pressingKeypad) return;
          if (document.activeElement !== keypadTargetInput && !touchKeypad.contains(document.activeElement)) {
            keypadTargetInput = null;
            updateKeypadVisibility();
          }
        }, 0);
      }
    });

    document.addEventListener("click", (event) => {
      if (touchKeypad.hidden) return;
      if (
        !touchKeypad.contains(event.target) &&
        !event.target.matches('#measurements [name^="value-"]') &&
        !event.target.closest('#measurements label[for^="value-"]')
      ) {
        keypadTargetInput = null;
        updateKeypadVisibility();
      }
    });

    const SCANNER_MODE_STORAGE_KEY = "plancheck-scanner-mode";
    const scannerModeButton = document.querySelector("#toggle-scanner-mode");

    function isScannerModeEnabled() {
      return measurementPage.dataset.scannerMode === "on";
    }

    function setScannerMode(enabled, persist = true) {
      if (persist) {
        try {
          localStorage.setItem(SCANNER_MODE_STORAGE_KEY, enabled ? "on" : "off");
        } catch {
          // Ignorujeme nedostupné úložiště.
        }
      }
      measurementPage.dataset.scannerMode = enabled ? "on" : "off";
      if (scannerModeButton) {
        scannerModeButton.setAttribute("aria-pressed", String(enabled));
        const span = scannerModeButton.querySelector("span");
        if (span) {
          span.textContent = enabled ? t("Zapnuto") : t("Vypnuto");
        }
      }
    }

    setScannerMode(localStorage.getItem(SCANNER_MODE_STORAGE_KEY) === "on", false);
    scannerModeButton?.addEventListener("click", () => setScannerMode(!isScannerModeEnabled()));

    const MEASUREMENT_DRAFTS_STORAGE_KEY = "plancheck-measurement-drafts";

    function readMeasurementDrafts() {
      try {
        const parsed = JSON.parse(localStorage.getItem(MEASUREMENT_DRAFTS_STORAGE_KEY) || "{}");
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    }

    function writeMeasurementDrafts(drafts) {
      try {
        if (Object.keys(drafts).length === 0) {
          localStorage.removeItem(MEASUREMENT_DRAFTS_STORAGE_KEY);
        } else {
          localStorage.setItem(MEASUREMENT_DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
        }
      } catch {
        // Ignorujeme nedostupné nebo plné úložiště.
      }
    }

    function hasUnsavedMeasurementData() {
      const serial = (form.elements.serialNumber?.value || "").trim();
      const valueInputs = [...measurements.querySelectorAll('[name^="value-"]')];
      return Boolean(serial) || valueInputs.some((input) => String(input.value || "").trim() !== "");
    }

    function saveMeasurementDraft(partId) {
      if (!partId) {
        return;
      }
      const serialNumber = form.elements.serialNumber?.value || "";
      const operatorValue = form.elements.operator?.value || "";
      const values = [...measurements.querySelectorAll('[name^="value-"]')].map((input) => input.value);
      const hasData = serialNumber.trim() !== "" || values.some((value) => String(value).trim() !== "");
      const drafts = readMeasurementDrafts();
      if (!hasData) {
        if (Object.hasOwn(drafts, partId)) {
          delete drafts[partId];
          writeMeasurementDrafts(drafts);
        }
        return;
      }
      drafts[partId] = {
        operator: operatorValue,
        serialNumber,
        values,
        savedAt: new Date().toISOString()
      };
      writeMeasurementDrafts(drafts);
    }

    function clearMeasurementDraft(partId) {
      if (!partId) {
        return;
      }
      const drafts = readMeasurementDrafts();
      if (Object.hasOwn(drafts, partId)) {
        delete drafts[partId];
        writeMeasurementDrafts(drafts);
      }
    }

    function restoreMeasurementDraft(partId) {
      if (!partId) {
        return false;
      }
      const drafts = readMeasurementDrafts();
      const draft = drafts[partId];
      if (!draft || typeof draft !== "object") {
        return false;
      }
      const operatorSelect = document.querySelector("#operator");
      if (draft.operator && [...operatorSelect.options].some((option) => option.value === draft.operator)) {
        operatorSelect.value = draft.operator;
      }
      if (form.elements.serialNumber) {
        form.elements.serialNumber.value = typeof draft.serialNumber === "string" ? draft.serialNumber : "";
      }
      const inputs = [...measurements.querySelectorAll('[name^="value-"]')];
      let restoredAnyValue = Boolean(form.elements.serialNumber?.value?.trim());
      inputs.forEach((input, index) => {
        const val = Array.isArray(draft.values) ? (draft.values[index] ?? "") : "";
        input.value = val;
        if (String(val).trim() !== "") {
          restoredAnyValue = true;
        }
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      if (restoredAnyValue && status) {
        status.className = "hint";
        status.textContent = t("Obnoven rozpracovaný koncept měření.");
      }
      return restoredAnyValue;
    }

    window.addEventListener("beforeunload", (event) => {
      if (isSwitchingLanguage) {
        return;
      }
      if (typeof selectedPartId !== "undefined" && selectedPartId) {
        saveMeasurementDraft(selectedPartId);
      }
      if (!window.electronAPI && hasUnsavedMeasurementData()) {
        event.preventDefault();
        event.returnValue = "";
      }
    });

    const SETTINGS_PIN_STORAGE_KEY = "plancheck-settings-pin";
    const ADMIN_NAME_STORAGE_KEY = "plancheck-admin-name";
    const SETUP_COMPLETED_STORAGE_KEY = "plancheck-setup-completed";
    let settingsUnlocked = false;
    let pendingPinCallback = null;
    const pinModal = document.querySelector("#pin-modal");
    const pinUnlockForm = document.querySelector("#pin-unlock-form");
    const pinUnlockInput = document.querySelector("#pin-unlock-input");
    const pinUnlockStatus = document.querySelector("#pin-unlock-status");
    const lockSettingsButton = document.querySelector("#lock-settings");
    const firstRunModal = document.querySelector("#first-run-modal");
    const firstRunForm = document.querySelector("#first-run-form");
    const firstRunStatus = document.querySelector("#first-run-status");

    function loadSettingsPinRecord() {
      try {
        const parsed = JSON.parse(localStorage.getItem(SETTINGS_PIN_STORAGE_KEY) || "null");
        if (parsed && typeof parsed.salt === "string" && typeof parsed.hash === "string") {
          return parsed;
        }
      } catch {
        // Ignorujeme poškozený záznam PINu.
      }
      return null;
    }

    function isSettingsPinConfigured() {
      return Boolean(loadSettingsPinRecord());
    }

    function getAdminName() {
      try {
        return localStorage.getItem(ADMIN_NAME_STORAGE_KEY) || "";
      } catch {
        return "";
      }
    }

    function saveAdminAndRegisterOperator(rawName) {
      const cleanName = typeof safeLine === "function"
        ? safeLine(String(rawName || ""), t("Jméno hlavního správce"))
        : String(rawName || "").trim();
      if (!cleanName) {
        throw new Error(t("Zadejte jméno hlavního správce."));
      }
      localStorage.setItem(ADMIN_NAME_STORAGE_KEY, cleanName);
      if (typeof operators !== "undefined" && Array.isArray(operators)) {
        const exists = operators.some((name) => name.toLowerCase() === cleanName.toLowerCase());
        if (!exists) {
          operators.push(cleanName);
          if (typeof persistOperators === "function") {
            persistOperators();
          } else if (typeof OPERATORS_STORAGE_KEY === "string") {
            localStorage.setItem(OPERATORS_STORAGE_KEY, JSON.stringify(operators));
          }
        }
        if (typeof renderOperatorList === "function") renderOperatorList();
        if (typeof renderOperatorOptions === "function") renderOperatorOptions(cleanName);
        if (typeof renderPartHeaderFields === "function") renderPartHeaderFields();
        if (typeof updateMeasurementAvailability === "function") updateMeasurementAvailability();
        if (typeof schedulePdfPreviewRefresh === "function") schedulePdfPreviewRefresh();
      }
      return cleanName;
    }

    function updatePinLockUi() {
      const configured = isSettingsPinConfigured();
      if (lockSettingsButton) {
        lockSettingsButton.hidden = !configured;
      }
      const currentField = document.querySelector("#pin-current-field");
      const removeButton = document.querySelector("#remove-pin-lock");
      const saveButton = document.querySelector("#save-pin-lock");
      const pinStatusBadge = document.querySelector("#pin-status-badge");
      const adminInput = document.querySelector("#admin-name-input");
      if (currentField) currentField.hidden = !configured;
      if (removeButton) removeButton.hidden = !configured;
      if (saveButton) saveButton.textContent = configured ? t("Změnit PIN") : t("Nastavit PIN");
      if (pinStatusBadge) {
        pinStatusBadge.textContent = configured ? t("PIN nastaven") : t("PIN nenastaven");
        pinStatusBadge.classList.toggle("is-ok", configured);
      }
      if (adminInput && document.activeElement !== adminInput) {
        adminInput.value = localStorage.getItem(ADMIN_NAME_STORAGE_KEY) || "";
      }
    }

    function requestSettingsUnlock(onSuccess) {
      pendingPinCallback = onSuccess;
      if (pinUnlockInput) pinUnlockInput.value = "";
      if (pinUnlockStatus) pinUnlockStatus.textContent = "";
      openAppModal(pinModal, pinUnlockInput);
    }

    function closePinModal() {
      pendingPinCallback = null;
      if (pinUnlockInput) pinUnlockInput.value = "";
      if (pinUnlockStatus) pinUnlockStatus.textContent = "";
      closeAppModal(pinModal);
    }

    document.querySelector("#close-pin-modal")?.addEventListener("click", closePinModal);
    document.querySelector("#cancel-pin-modal")?.addEventListener("click", closePinModal);

    pinUnlockForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (pinUnlockStatus) pinUnlockStatus.textContent = "";
      const record = loadSettingsPinRecord();
      if (!record) {
        settingsUnlocked = true;
        const cb = pendingPinCallback;
        closePinModal();
        cb?.();
        return;
      }
      const pin = (pinUnlockInput?.value || "").trim();
      try {
        const ok = await PlanCheckCore.verifyPinRecord(pin, record);
        if (!ok) {
          if (pinUnlockStatus) pinUnlockStatus.textContent = t("Nesprávný PIN.");
          pinUnlockInput?.select();
          return;
        }
        settingsUnlocked = true;
        const cb = pendingPinCallback;
        closePinModal();
        cb?.();
      } catch (error) {
        if (pinUnlockStatus) pinUnlockStatus.textContent = error.message;
      }
    });

    lockSettingsButton?.addEventListener("click", () => {
      settingsUnlocked = false;
      if (typeof setPage === "function") {
        setPage("measurement");
      }
      showSettingsSaveToast(t("Nastavení bylo zamčeno."));
    });

    document.querySelector("#save-admin-name")?.addEventListener("click", () => {
      const input = document.querySelector("#admin-name-input");
      const statusEl = document.querySelector("#admin-name-status");
      if (statusEl) {
        statusEl.className = "hint";
        statusEl.textContent = "";
      }
      try {
        const savedName = saveAdminAndRegisterOperator(input?.value || "");
        if (input) input.value = savedName;
        const message = t("Hlavní správce „{0}“ byl uložen a přidán do seznamu obsluh.", savedName);
        if (statusEl) {
          statusEl.className = "hint success";
          statusEl.textContent = message;
        }
        showSettingsSaveToast(message);
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = error.message;
        }
      }
    });

    document.querySelector("#save-pin-lock")?.addEventListener("click", async () => {
      const statusEl = document.querySelector("#pin-lock-status");
      const currentInput = document.querySelector("#pin-current-input");
      const newInput = document.querySelector("#pin-new-input");
      const confirmInput = document.querySelector("#pin-confirm-input");
      if (statusEl) {
        statusEl.className = "hint";
        statusEl.textContent = "";
      }
      try {
        const existing = loadSettingsPinRecord();
        if (existing) {
          const validCurrent = await PlanCheckCore.verifyPinRecord((currentInput?.value || "").trim(), existing);
          if (!validCurrent) {
            throw new Error(t("Současný PIN není správný."));
          }
        }
        const nextPin = (newInput?.value || "").trim();
        const confirmPin = (confirmInput?.value || "").trim();
        if (!PlanCheckCore.validatePinFormat(nextPin)) {
          throw new Error(t("PIN musí obsahovat 4 až 12 číslic."));
        }
        if (nextPin !== confirmPin) {
          throw new Error(t("Nový PIN a potvrzení se neshodují."));
        }
        const salt = PlanCheckCore.generatePinSaltHex();
        const hash = await PlanCheckCore.hashPinWithSalt(nextPin, salt);
        localStorage.setItem(SETTINGS_PIN_STORAGE_KEY, JSON.stringify({ version: 1, salt, hash }));
        settingsUnlocked = true;
        if (currentInput) currentInput.value = "";
        if (newInput) newInput.value = "";
        if (confirmInput) confirmInput.value = "";
        updatePinLockUi();
        if (statusEl) {
          statusEl.className = "hint success";
          statusEl.textContent = existing ? t("PIN pro Nastavení byl změněn.") : t("PIN pro Nastavení byl nastaven.");
        }
        showSettingsSaveToast(existing ? t("PIN pro Nastavení byl změněn.") : t("PIN pro Nastavení byl nastaven."));
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = error.message;
        }
      }
    });

    document.querySelector("#remove-pin-lock")?.addEventListener("click", async () => {
      const statusEl = document.querySelector("#pin-lock-status");
      const currentInput = document.querySelector("#pin-current-input");
      if (statusEl) {
        statusEl.className = "hint";
        statusEl.textContent = "";
      }
      try {
        const existing = loadSettingsPinRecord();
        if (!existing) {
          return;
        }
        const validCurrent = await PlanCheckCore.verifyPinRecord((currentInput?.value || "").trim(), existing);
        if (!validCurrent) {
          throw new Error(t("Pro zrušení zadejte současný PIN."));
        }
        localStorage.removeItem(SETTINGS_PIN_STORAGE_KEY);
        settingsUnlocked = false;
        if (currentInput) currentInput.value = "";
        const newInput = document.querySelector("#pin-new-input");
        const confirmInput = document.querySelector("#pin-confirm-input");
        if (newInput) newInput.value = "";
        if (confirmInput) confirmInput.value = "";
        updatePinLockUi();
        if (statusEl) {
          statusEl.className = "hint success";
          statusEl.textContent = t("Zámek nastavení (PIN) byl zrušen.");
        }
        showSettingsSaveToast(t("Zámek nastavení (PIN) byl zrušen."));
      } catch (error) {
        if (statusEl) {
          statusEl.className = "hint error";
          statusEl.textContent = error.message;
        }
      }
    });

    firstRunForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (firstRunStatus) firstRunStatus.textContent = "";
      const nameInput = document.querySelector("#setup-admin-name");
      const pinInput = document.querySelector("#setup-admin-pin");
      const confirmInput = document.querySelector("#setup-admin-pin-confirm");
      try {
        const rawName = (nameInput?.value || "").trim();
        if (!rawName) {
          nameInput?.focus();
          throw new Error(t("Zadejte jméno hlavního správce."));
        }
        const pin = (pinInput?.value || "").trim();
        const confirmPin = (confirmInput?.value || "").trim();
        if (!PlanCheckCore.validatePinFormat(pin)) {
          pinInput?.focus();
          throw new Error(t("PIN musí obsahovat 4 až 12 číslic."));
        }
        if (pin !== confirmPin) {
          confirmInput?.focus();
          throw new Error(t("Nový PIN a potvrzení se neshodují."));
        }
        const salt = PlanCheckCore.generatePinSaltHex();
        const hash = await PlanCheckCore.hashPinWithSalt(pin, salt);
        const savedName = saveAdminAndRegisterOperator(rawName);
        localStorage.setItem(SETTINGS_PIN_STORAGE_KEY, JSON.stringify({ version: 1, salt, hash }));
        localStorage.setItem(SETUP_COMPLETED_STORAGE_KEY, "1");
        settingsUnlocked = true;
        if (pinInput) pinInput.value = "";
        if (confirmInput) confirmInput.value = "";
        closeAppModal(firstRunModal);
        updatePinLockUi();
        showSettingsSaveToast(t("Hlavní správce „{0}“ byl vytvořen a PIN nastaven.", savedName));
      } catch (error) {
        if (firstRunStatus) {
          firstRunStatus.textContent = error.message;
        }
      }
    });

    document.querySelector("#skip-first-run")?.addEventListener("click", () => {
      localStorage.setItem(SETUP_COMPLETED_STORAGE_KEY, "1");
      closeAppModal(firstRunModal);
    });

    function maybeOpenFirstRunSetup() {
      if (!firstRunModal) return;
      if (localStorage.getItem(SETUP_COMPLETED_STORAGE_KEY) === "1") return;
      if (isSettingsPinConfigured()) return;
      if (typeof operators !== "undefined" && Array.isArray(operators) && operators.length > 0) return;
      if (typeof parts !== "undefined" && Array.isArray(parts) && parts.length > 0) return;
      if (getOpenAppModals().length > 0) return;
      if (firstRunStatus) firstRunStatus.textContent = "";
      openAppModal(firstRunModal, document.querySelector("#setup-admin-name"));
    }

    updatePinLockUi();

    // Auto-lock Settings after 10 minutes of inactivity when PIN lock is active
    const SETTINGS_AUTO_LOCK_MS = 10 * 60 * 1000;
    let settingsAutoLockTimer = null;
    function resetSettingsAutoLockTimer() {
      if (settingsAutoLockTimer) {
        window.clearTimeout(settingsAutoLockTimer);
        settingsAutoLockTimer = null;
      }
      if (!settingsUnlocked || !isSettingsPinConfigured() || !settingsPage || settingsPage.hidden) {
        return;
      }
      settingsAutoLockTimer = window.setTimeout(() => {
        if (settingsUnlocked && isSettingsPinConfigured() && !settingsPage.hidden) {
          settingsUnlocked = false;
          if (typeof setPage === "function") setPage("measurement");
          showSettingsSaveToast(t("Nastavení bylo po nečinnosti automaticky uzamčeno."));
        }
      }, SETTINGS_AUTO_LOCK_MS);
    }
    for (const evtName of ["pointerdown", "keydown", "input"]) {
      document.addEventListener(evtName, () => {
        if (settingsUnlocked && settingsPage && !settingsPage.hidden && isSettingsPinConfigured()) {
          resetSettingsAutoLockTimer();
        }
      }, { passive: true });
    }

    // Enter key shortcuts on standalone Settings inputs
    const bindEnterToButton = (inputSel, buttonSel) => {
      document.querySelector(inputSel)?.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          document.querySelector(buttonSel)?.click();
        }
      });
    };
    bindEnterToButton("#new-operator", "#add-operator");
    bindEnterToButton("#admin-name-input", "#save-admin-name");
    bindEnterToButton("#pin-confirm-input", "#save-pin-lock");

    document.addEventListener("keydown", (event) => {
      if (getOpenAppModals().length > 0 || document.querySelector("dialog[open]")) {
        return;
      }
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key === "Enter" && !measurementPage.hidden) {
        event.preventDefault();
        form.requestSubmit();
        return;
      }
      if (mod && (event.key === "p" || event.key === "P")) {
        const previewBtn = document.querySelector("#show-pdf-preview");
        if (previewBtn && !previewBtn.hidden) {
          event.preventDefault();
          previewBtn.click();
        }
        return;
      }
      if (event.altKey && !mod && !event.shiftKey) {
        if (event.key === "1") {
          event.preventDefault();
          if (typeof setPage === "function") setPage("measurement");
        } else if (event.key === "2") {
          event.preventDefault();
          if (typeof setPage === "function") setPage("history");
        } else if (event.key === "3") {
          event.preventDefault();
          if (typeof setPage === "function") setPage("settings");
        }
      }
    });


