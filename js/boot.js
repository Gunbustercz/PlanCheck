"use strict";

    const t = PlanCheckI18n.t;
    PlanCheckI18n.translateDocument(document);
      document.querySelector("#measurement-page .intro")?.setAttribute("data-title", t("Nové měření"));
    window.electronAPI?.setLanguage?.(PlanCheckI18n.language);

    const LANGUAGE_DRAFT_KEY = "plancheck-language-draft";
    {
      const english = PlanCheckI18n.language === "en";
      const button = document.querySelector("#toggle-language");
      const label = t(english ? "Přepnout jazyk na češtinu" : "Přepnout jazyk na angličtinu");
      button.querySelector("span").textContent = english ? "CS" : "EN";
      button.title = label;
      button.setAttribute("aria-label", label);
      button.addEventListener("click", () => {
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
          operator: document.querySelector("#operator").value,
          serialNumber: document.querySelector("#serial-number").value,
          values: [...document.querySelectorAll('#measurements [name^="value-"]')].map((input) => input.value)
        }));
        PlanCheckI18n.setLanguage(english ? "cs" : "en");
        window.location.reload();
      });
    }

    function restoreLanguageDraft() {
      const stored = sessionStorage.getItem(LANGUAGE_DRAFT_KEY);
      sessionStorage.removeItem(LANGUAGE_DRAFT_KEY);
      if (!stored) {
        return;
      }
      try {
        const draft = JSON.parse(stored);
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
      } catch {
        // Poškozený koncept se ignoruje.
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
    const APP_VERSION = "1.5.0";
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
      document.body.dataset.theme = dark ? "dark" : "light";
      const button = document.querySelector("#toggle-theme");
      button.setAttribute("aria-pressed", String(dark));
      const label = dark ? t("Světlý režim") : t("Tmavý režim");
      button.querySelector("span").textContent = label;
      button.setAttribute("aria-label", label);
      button.title = label;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
      } catch {
        // Uložení motivu může selhat při plném nebo blokovaném úložišti.
      }
    }

    applyTheme(loadSavedTheme());
    const directoryStatus = document.querySelector("#directory-status");
    const pdfDirectoryStatus = document.querySelector("#pdf-directory-status");
    const measurementPage = document.querySelector("#measurement-page");
    const touchModeButton = document.querySelector("#toggle-touch-mode");
    const touchModeStatus = document.querySelector("#touch-mode-status");
    const TOUCH_MODE_STORAGE_KEY = "plancheck-touch-mode";
    const touchKeypad = document.querySelector("#touch-keypad");
    let keypadTargetInput = null;

    function updateKeypadVisibility() {
      const touchOn = measurementPage.dataset.touchMode === "on";
      if (!touchOn || !keypadTargetInput || !keypadTargetInput.isConnected) {
        touchKeypad.hidden = true;
        keypadTargetInput = null;
        measurementPage.classList?.remove("keypad-open");
        return;
      }
      touchKeypad.hidden = false;
      measurementPage.classList?.add("keypad-open");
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

    function moveToNextMeasurementField(currentInput) {
      const valueInputs = Array.from(measurements.querySelectorAll('[name^="value-"]'));
      const currentPosition = valueInputs.indexOf(currentInput);
      if (currentPosition >= 0 && currentPosition < valueInputs.length - 1) {
        valueInputs[currentPosition + 1].focus();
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
      if (key === "enter") {
        if (!moveToNextMeasurementField(keypadTargetInput)) {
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
      keypadTargetInput.focus();
      try {
        keypadTargetInput.setSelectionRange(nextCursor, nextCursor);
      } catch {
        // Některé typy vstupů nepodporují setSelectionRange.
      }
    }

    touchKeypad.addEventListener("click", (event) => {
      const keyButton = event.target.closest(".keypad-key");
      if (!keyButton) return;
      event.preventDefault();
      handleKeypadInput(keyButton.dataset.key);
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
          if (document.activeElement !== keypadTargetInput && !touchKeypad.contains(document.activeElement)) {
            keypadTargetInput = null;
            updateKeypadVisibility();
          }
        }, 0);
      }
    });

    document.addEventListener("click", (event) => {
      if (touchKeypad.hidden) return;
      if (!touchKeypad.contains(event.target) && !event.target.matches('#measurements [name^="value-"]')) {
        keypadTargetInput = null;
        updateKeypadVisibility();
      }
    });

