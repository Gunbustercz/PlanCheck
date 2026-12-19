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
        // Rozepsané měření se při přepnutí jazyka zachová.
        sessionStorage.setItem(LANGUAGE_DRAFT_KEY, JSON.stringify({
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
      } catch {
        // Poškozený koncept se ignoruje.
      }
    }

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
    const APP_VERSION = "1.0.13";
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
        localStorage.setItem("schlote-theme", dark ? "dark" : "light");
      } catch {
        // Uložení motivu může selhat při plném nebo blokovaném úložišti.
      }
    }

    applyTheme(localStorage.getItem("schlote-theme") === "dark" ? "dark" : "light");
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
        return;
      }
      touchKeypad.hidden = false;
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
      }
    }

    function handleKeypadInput(key) {
      if (!keypadTargetInput) return;
      if (key === "backspace") {
        keypadTargetInput.value = keypadTargetInput.value.slice(0, -1);
      } else if (key === "clear") {
        keypadTargetInput.value = "";
      } else if (key === "enter") {
        moveToNextMeasurementField(keypadTargetInput);
        return;
      } else {
        keypadTargetInput.value += key;
      }
      keypadTargetInput.dispatchEvent(new Event("input", { bubbles: true }));
      keypadTargetInput.focus();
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

