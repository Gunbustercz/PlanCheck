"use strict";

    async function applyBundledDefaultSettings() {
      const existingKeys = [
        PARTS_STORAGE_KEY, OPERATORS_STORAGE_KEY, STORAGE_KEY, DFQ_SHARED_SETTINGS_STORAGE_KEY,
        DFQ_TYPE_SETTINGS_STORAGE_KEY, DFQ_PROFILE_VERSION_STORAGE_KEY, CHARACTERISTIC_TYPE_K2009_STORAGE_KEY, ...LEGACY_STORAGE_KEYS
      ];
      if (dfqSettingsLoadError || !dfqTypeSettings || existingKeys.some((key) => localStorage.getItem(key) !== null)) {
        return;
      }
      try {
        let imported;
        if (window.electronAPI?.getDefaultSettings) {
          imported = JSON.parse(await window.electronAPI.getDefaultSettings());
        } else {
          const response = await fetch("./default-settings.json");
          if (!response.ok) {
            throw new Error(t("Výchozí zálohu se nepodařilo načíst ({0}).", response.status));
          }
          imported = await response.json();
        }
        if (imported.version === 1 && Array.isArray(imported.dfqSettings)) {
          migrateCharacteristicToleranceSettings(imported.dfqSettings);
          migrateCharacteristicUnitSettings(imported.dfqSettings);
        }
        const backup = validateBackup(imported);
        persistImportedBackup(backup);
        parts = backup.parts;
        dfqSettings = backup.dfqSettings;
        dfqTypeSettings = backup.dfqTypeSettings;
        dfqSettingsLoadError = "";
        dfqTypeK2009LoadError = "";
        characteristicTypeK2009 = backup.characteristicTypeK2009;
        resetDfqEditorDraft();
        filenameTemplate = backup.filenameTemplate;
        pdfFilenameTemplate = backup.pdfFilenameTemplate;
        pdfHeaderTitle = backup.pdfHeaderTitle;
        pdfHeaderSubtitle = backup.pdfHeaderSubtitle;
        dfqParentPath = backup.dfqParentPath;
        dfqSubfolderName = backup.dfqSubfolderName;
        document.querySelector("#dfq-subfolder-name").value = dfqSubfolderName;
        generateDfq = backup.generateDfq !== false;
        generatePdf = backup.generatePdf !== false;
        document.querySelector("#generate-dfq").checked = generateDfq;
        document.querySelector("#generate-pdf").checked = generatePdf;
        operators = backup.operators;
        selectedPartId = backup.selectedPartId;
        if (backup.theme) {
          applyTheme(backup.theme);
        }
        if (backup.palette) {
          applyPalette(backup.palette);
        }
        editedPartId = selectedPartId;
      } catch (error) {
        console.warn(t("Výchozí zálohu se nepodařilo použít:"), error);
      }
    }

    applyBundledDefaultSettings().finally(() => {
      resetDfqEditorDraft();
      document.querySelector("#dfq-filename-template").value = filenameTemplate;
      document.querySelector("#pdf-filename-template").value = pdfFilenameTemplate;
      document.querySelector("#pdf-header-title").value = displayPdfHeaderText(pdfHeaderTitle);
      document.querySelector("#pdf-header-subtitle").value = displayPdfHeaderText(pdfHeaderSubtitle);
      document.querySelector("#dfq-parent-path").value = dfqParentPath;
      renderPartOptions();
      renderPartHeaderFields();
      renderCharacteristics();
      renderOperatorList();
      renderMeasurements();
      const restoredLangDraft = restoreLanguageDraft();
      if (!restoredLangDraft) {
        restoreMeasurementDraft(selectedPartId);
      }
      if (!restoredLangDraft || settingsPage.hidden) {
        showSettingsTab("parts");
      }
      renderSettings();
      restoreDirectorySelection();
      if (typeof maybeOpenFirstRunSetup === "function") {
        maybeOpenFirstRunSetup();
      }
    });
