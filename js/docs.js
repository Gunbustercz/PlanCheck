"use strict";

    async function openDocumentation(kind) {
      const modal = document.querySelector("#documentation-modal");
      const title = document.querySelector("#documentation-title");
      const content = document.querySelector("#documentation-content");
      title.textContent = kind === "license" ? t("Licence GNU GPL v3") : t("Uživatelský manuál");
      content.textContent = t("Načítání dokumentu…");
      openAppModal(modal, document.querySelector("#close-documentation"));
      try {
        if (window.electronAPI?.readDocumentation) {
          content.textContent = await window.electronAPI.readDocumentation(kind);
        } else {
          const manualFile = PlanCheckI18n.language === "en" ? "./MANUAL.en.md" : PlanCheckI18n.language === "de" ? "./MANUAL.de.md" : "./MANUAL.md";
          const response = await fetch(kind === "license" ? "./LICENSE.txt" : manualFile);
          if (!response.ok) throw new Error(t("Dokument se nepodařilo načíst ({0}).", response.status));
          content.textContent = await response.text();
        }
      } catch (error) {
        content.textContent = error.message;
      }
    }

    document.querySelector("#show-manual").addEventListener("click", () => openDocumentation("manual"));
    document.querySelectorAll("[data-pdf-guide]").forEach((link) => link.addEventListener("click", (event) => {
      if (window.electronAPI?.openPdfGuide) {
        event.preventDefault();
        window.electronAPI.openPdfGuide(link.dataset.pdfGuide).catch((error) => {
          const status = document.querySelector("#update-status");
          if (status) status.textContent = error.message;
        });
      }
    }));
    document.querySelector("#close-documentation").addEventListener("click", () => {
      closeAppModal(document.querySelector("#documentation-modal"));
    });
    document.querySelector("#close-pdf-preview").addEventListener("click", () => {
      closeAppModal(document.querySelector("#pdf-preview-modal"));
      clearPdfPreview(document.querySelector("#main-pdf-preview-pages"));
    });

    document.querySelector("#save-dfq-parent-path").addEventListener("click", () => {
      try {
        const nextPath = safeLine(
          document.querySelector("#dfq-parent-path").value,
          t("Výchozí složka pro ukládání DFQ")
        );
        if (!nextPath) {
          throw new Error(t("Zadejte výchozí složku pro ukládání DFQ."));
        }
        localStorage.setItem(DFQ_PARENT_PATH_STORAGE_KEY, nextPath);
        dfqParentPath = nextPath;
        settingsStatus.className = "success";
        settingsStatus.textContent = t("Výchozí složka DFQ byla uložena a bude součástí zálohy.");
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Výchozí cestu DFQ se nepodařilo uložit: {0}", error.message);
      }
    });

    document.querySelector("#save-dfq-subfolder").addEventListener("click", () => {
      try {
        const nextSubfolderName = validateDfqSubfolderName(
          document.querySelector("#dfq-subfolder-name").value
        );
        localStorage.setItem(DFQ_SUBFOLDER_NAME_STORAGE_KEY, nextSubfolderName);
        dfqSubfolderName = nextSubfolderName;
        if (targetDirectory) {
          showSelectedDfqDirectoryStatus(targetDirectory);
        }
        settingsStatus.className = "success";
        settingsStatus.textContent = nextSubfolderName
          ? t("Podsložka DFQ „{0}“ byla uložena.", nextSubfolderName)
          : t("Podsložka DFQ byla vypnuta; soubory se ukládají přímo do vybrané složky.");
        showSettingsSaveToast(t("Podsložka DFQ byla uložená."));
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Podsložku DFQ se nepodařilo uložit: {0}", error.message);
      }
    });

    document.querySelector("#choose-directory").addEventListener("click", async () => {
      try {
        if (window.electronAPI) {
          const selectedDirectory = await window.electronAPI.selectDirectory("dfq", dfqParentPath);
          if (!selectedDirectory) {
            return;
          }
          targetDirectory = selectedDirectory;
          if (selectedDirectory.parentPath) {
            dfqParentPath = selectedDirectory.parentPath;
            document.querySelector("#dfq-parent-path").value = dfqParentPath;
            localStorage.setItem(DFQ_PARENT_PATH_STORAGE_KEY, dfqParentPath);
          }
        } else {
          const selectedDirectory = await window.showDirectoryPicker({ mode: "readwrite" });
          await updateStoredDirectory("put", selectedDirectory);
          await updateStoredDirectory("delete", undefined, LEGACY_DIRECTORY_HANDLE_KEY);
          targetDirectory = selectedDirectory;
        }
        showSelectedDfqDirectoryStatus(targetDirectory);
        settingsStatus.className = "success";
        settingsStatus.textContent = dfqSubfolderName
          ? t("Cílová složka DFQ byla uložena. Podsložka „{0}“ se vytvoří při ukládání DFQ, pokud ještě neexistuje.", dfqSubfolderName)
          : t("Cílová složka DFQ byla uložena. Soubory se budou ukládat přímo do této složky.");
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }
        showDirectoryStatus(t("Složku se nepodařilo nastavit: {0}", error.message), true);
      }
    });

    document.querySelector("#clear-directory").addEventListener("click", async () => {
      if (!window.confirm(t("Opravdu zrušit výběr cílové složky DFQ?"))) {
        return;
      }
      try {
        if (window.electronAPI) {
          await window.electronAPI.clearDirectory("dfq");
        } else {
          await updateStoredDirectory("delete");
          await updateStoredDirectory("delete", undefined, LEGACY_DIRECTORY_HANDLE_KEY);
        }
        targetDirectory = null;
        showDirectoryStatus(t("Není vybrána cílová složka. Vyberte složku nebo se soubor při uložení nabídne ke stažení."));
        settingsStatus.className = "success";
        settingsStatus.textContent = t("Výběr cílové složky byl zrušen.");
      } catch (error) {
        showDirectoryStatus(t("Výběr složky se nepodařilo zrušit: {0}", error.message), true);
      }
    });

    document.querySelector("#choose-pdf-directory").addEventListener("click", async () => {
      try {
        const selectedDirectory = window.electronAPI
          ? await window.electronAPI.selectDirectory("pdf")
          : await window.showDirectoryPicker({ mode: "readwrite" });
        if (!selectedDirectory) {
          return;
        }
        if (!window.electronAPI) {
          await updateStoredDirectory("put", selectedDirectory, PDF_DIRECTORY_HANDLE_KEY);
        }
        pdfTargetDirectory = selectedDirectory;
        showPdfDirectoryStatus(t("Vybraná složka: {0}.", pdfTargetDirectory.name));
        document.querySelector("#pdf-settings-status").className = "success";
        document.querySelector("#pdf-settings-status").textContent = t("Cílová složka PDF byla uložena.");
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }
        showPdfDirectoryStatus(t("Složku PDF se nepodařilo nastavit: {0}", error.message), true);
      }
    });

    document.querySelector("#clear-pdf-directory").addEventListener("click", async () => {
      if (!window.confirm(t("Opravdu zrušit výběr cílové složky PDF?"))) {
        return;
      }
      try {
        if (window.electronAPI) {
          await window.electronAPI.clearDirectory("pdf");
        } else {
          await updateStoredDirectory("delete", undefined, PDF_DIRECTORY_HANDLE_KEY);
        }
        pdfTargetDirectory = null;
        showPdfDirectoryStatus(t("Není vybrána cílová složka. Vyberte složku nebo se soubor při uložení nabídne ke stažení."));
        document.querySelector("#pdf-settings-status").className = "success";
        document.querySelector("#pdf-settings-status").textContent = t("Výběr cílové složky PDF byl zrušen.");
      } catch (error) {
        showPdfDirectoryStatus(t("Výběr složky PDF se nepodařilo zrušit: {0}", error.message), true);
      }
    });

    document.querySelector("#save-pdf-settings").addEventListener("click", () => {
      const pdfSettingsStatus = document.querySelector("#pdf-settings-status");
      pdfSettingsStatus.className = "";
      try {
        const nextTemplate = validateFilenameTemplate(
          document.querySelector("#pdf-filename-template").value,
          "PDF"
        );
        localStorage.setItem(PDF_FILENAME_TEMPLATE_STORAGE_KEY, nextTemplate);
        pdfFilenameTemplate = nextTemplate;
        pdfSettingsStatus.className = "success";
        pdfSettingsStatus.textContent = t("Nastavení názvu souboru PDF bylo uloženo.");
        showSettingsSaveToast(t("Nastavení PDF bylo uložené."));
      } catch (error) {
        pdfSettingsStatus.className = "error";
        pdfSettingsStatus.textContent = error.message;
        showSettingsSaveToast(t("Nastavení PDF se nepodařilo uložit."), true);
      }
    });

    document.querySelector("#save-pdf-header").addEventListener("click", () => {
      const pdfSettingsStatus = document.querySelector("#pdf-settings-status");
      pdfSettingsStatus.className = "";
      try {
        const nextTitle = validatePdfHeaderText(
          storedHeaderText(document.querySelector("#pdf-header-title").value),
          t("Hlavní nadpis PDF"),
          80
        );
        const nextSubtitle = validatePdfHeaderText(
          storedHeaderText(document.querySelector("#pdf-header-subtitle").value),
          t("Podnadpis PDF"),
          120
        );
        persistPdfHeader(nextTitle, nextSubtitle);
        pdfHeaderTitle = nextTitle;
        pdfHeaderSubtitle = nextSubtitle;
        pdfSettingsStatus.className = "success";
        pdfSettingsStatus.textContent = t("Hlavička PDF byla uložena.");
        schedulePdfPreviewRefresh();
        showSettingsSaveToast(t("Hlavička PDF byla uložená."));
      } catch (error) {
        pdfSettingsStatus.className = "error";
        pdfSettingsStatus.textContent = error.message;
        showSettingsSaveToast(t("Hlavičku PDF se nepodařilo uložit."), true);
      }
    });

    for (const [id, tab] of [["#dfq-header-tab", "header"], ["#dfq-type-tab", "type"]]) {
      document.querySelector(id).addEventListener("click", () => {
        syncDfqEditorDraft();
        dfqEditorTab = tab;
        settingsList.scrollTop = 0;
        renderDfqFields();
      });
    }

    document.querySelector("#dfq-type-selector").addEventListener("change", (event) => {
      syncDfqEditorDraft();
      selectedDfqType = event.target.value;
      settingsList.scrollTop = 0;
      renderDfqFields();
      renderPlaceholderReference();
    });

    document.querySelector("#add-setting").addEventListener("click", () => {
      syncDfqEditorDraft();
      const current = dfqEditorTab === "header" ? dfqHeaderDraft : dfqTypeSettingsDraft[selectedDfqType];
      current.push({ code: "K0000", value: "", group: dfqEditorTab === "header" ? "header" : "characteristic" });
      renderDfqFields();
      settingsList.lastElementChild.querySelector('input[name="code"]').focus();
    });

    document.querySelector("#add-characteristic-type").addEventListener("click", async () => {
      try {
        const entered = await requestTextInput(t("Přidat vlastní typ charakteristiky"), t("Název typu charakteristiky"));
        if (entered === null) return;
        const name = safeLine(entered, t("Název typu charakteristiky"));
        const current = readCharacteristicTypeK2009Inputs();
        if (!name || name.length > 100 || Object.keys(current).some((type) => type.toLocaleLowerCase() === name.toLocaleLowerCase())) {
          throw new Error(t("Zadejte jedinečný název typu o nejvýše 100 znacích."));
        }
        syncDfqEditorDraft();
        dfqTypeSettingsDraft = Object.fromEntries([
          ...Object.entries(dfqTypeSettingsDraft),
          [name, structuredClone(dfqTypeSettingsDraft.Drsnost)]
        ]);
        const values = Object.fromEntries([...Object.entries(current), [name, ""]]);
        renderCharacteristicTypeK2009Settings(values);
        renderDfqTypeSelector(values);
        document.querySelector("#characteristic-type-k2009-settings").lastElementChild?.querySelector("input")?.focus();
        settingsStatus.className = "";
        settingsStatus.textContent = t("Změnu potvrďte uložením nastavení DFQ.");
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = error.message;
      }
    });

    document.querySelector("#save-settings").addEventListener("click", () => {
      settingsStatus.className = "";
      try {
        if (dfqSettingsLoadError || !dfqTypeSettingsDraft) {
          throw new Error(t("Nejprve obnovte poškozené nastavení DFQ ze zálohy nebo výchozího nastavení."));
        }
        syncDfqEditorDraft();
        const nextTypeK2009Values = collectCharacteristicTypeK2009();
        const nextTypeSettings = validateDfqTypeSettings(dfqTypeSettingsDraft, nextTypeK2009Values, dfqHeaderDraft);
        const nextSettings = [...dfqHeaderDraft, ...nextTypeSettings.Drsnost];
        const nextDfqSubfolderName = validateDfqSubfolderName(
          document.querySelector("#dfq-subfolder-name").value
        );
        const nextFilenameTemplate = validateFilenameTemplate(
          document.querySelector("#dfq-filename-template").value
        );
        validateSettings(nextSettings);
        persistDfqConfiguration(nextSettings, nextFilenameTemplate, nextTypeK2009Values, nextDfqSubfolderName, nextTypeSettings);
        dfqSettings = nextSettings;
        dfqTypeSettings = structuredClone(nextTypeSettings);
        characteristicTypeK2009 = nextTypeK2009Values;
        resetDfqEditorDraft();
        document.querySelectorAll('#characteristic-list select[data-field="characteristicType"]').forEach((select) => {
          renderCharacteristicTypeOptions(select, select.value);
        });
        filenameTemplate = nextFilenameTemplate;
        dfqSubfolderName = nextDfqSubfolderName;
        if (targetDirectory) {
          showSelectedDfqDirectoryStatus(targetDirectory);
        }
        settingsStatus.className = "success";
        settingsStatus.textContent = t("Nastavení DFQ, hodnoty K2009, název souboru i podsložka byly uloženy.");
        showSettingsSaveToast(t("Nastavení DFQ bylo uložené."));
        renderSettings();
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = error.message;
      }
    });

    document.querySelector("#reset-settings").addEventListener("click", () => {
      if (dfqTypeK2009LoadError) {
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Seznam typů a hodnot K2009 je poškozený. Obnovte zálohu; obnovení výchozích hodnot by mohlo odstranit vlastní typy.");
        return;
      }
      if (!window.confirm(t("Opravdu obnovit výchozí mapování DFQ pro všechny typy, hodnoty K2009 vestavěných typů, název souboru a podsložku? Vlastní typy a jejich hodnoty K2009 zůstanou zachovány."))) {
        return;
      }
      try {
        const previousDfqSettings = structuredClone(dfqSettings);
        const previousDfqTypeSettings = structuredClone(dfqTypeSettings);
        const previousDfqSettingsLoadError = dfqSettingsLoadError;
        const previousTypeK2009Values = structuredClone(characteristicTypeK2009);
        const previousFilenameTemplate = filenameTemplate;
        const previousDfqSubfolderName = dfqSubfolderName;
        let defaultDfqSettings = structuredClone(defaultSettings);
        const defaultTypeK2009Values = Object.fromEntries([
          ...Object.entries(defaultCharacteristicTypeK2009),
          ...Object.entries(characteristicTypeK2009).filter(([type]) => !builtinCharacteristicTypes.includes(type))
        ]);
        let defaultTypeSettings = createDfqTypeSettings(defaultDfqSettings, defaultTypeK2009Values);
        ({ settings: defaultDfqSettings, typeSettings: defaultTypeSettings } = configureQdasProfiles(defaultDfqSettings, defaultTypeSettings));
        persistDfqConfiguration(defaultDfqSettings, DEFAULT_FILENAME_TEMPLATE, defaultTypeK2009Values, "", defaultTypeSettings);
        dfqSettings = defaultDfqSettings;
        dfqTypeSettings = defaultTypeSettings;
        dfqSettingsLoadError = "";
        characteristicTypeK2009 = defaultTypeK2009Values;
        resetDfqEditorDraft();
        filenameTemplate = DEFAULT_FILENAME_TEMPLATE;
        dfqSubfolderName = "";
        document.querySelector("#dfq-subfolder-name").value = "";
        document.querySelector("#dfq-filename-template").value = filenameTemplate;
        if (targetDirectory) {
          showSelectedDfqDirectoryStatus(targetDirectory);
        }
        renderSettings();
        settingsStatus.className = "success";
        settingsStatus.textContent = t("Bylo obnoveno výchozí nastavení DFQ.");
        showSettingsSaveToast(t("Výchozí nastavení DFQ bylo obnoveno."), false, previousDfqTypeSettings && !previousDfqSettingsLoadError ? () => {
          persistDfqConfiguration(previousDfqSettings, previousFilenameTemplate, previousTypeK2009Values, previousDfqSubfolderName, previousDfqTypeSettings);
          dfqSettings = previousDfqSettings;
          dfqTypeSettings = previousDfqTypeSettings;
          characteristicTypeK2009 = previousTypeK2009Values;
          resetDfqEditorDraft();
          filenameTemplate = previousFilenameTemplate;
          dfqSubfolderName = previousDfqSubfolderName;
          document.querySelector("#dfq-subfolder-name").value = previousDfqSubfolderName;
          document.querySelector("#dfq-filename-template").value = filenameTemplate;
          if (targetDirectory) {
            showSelectedDfqDirectoryStatus(targetDirectory);
          }
          renderSettings();
          settingsStatus.className = "success";
          settingsStatus.textContent = t("Obnovení výchozího nastavení DFQ bylo vráceno zpět.");
        } : null);
      } catch (error) {
        settingsStatus.className = "error";
        settingsStatus.textContent = t("Nastavení se nepodařilo obnovit: {0}", error.message);
      }
    });

    document.querySelector("#export-settings").addEventListener("click", () => {
      backupStatus.className = "hint";
      (async () => {
        try {
        if (dfqSettingsLoadError) throw new Error(t("Nejprve obnovte poškozené nastavení DFQ ze zálohy nebo výchozího nastavení."));
        validateDfqTypeSettings(dfqTypeSettings, characteristicTypeK2009, dfqSettings.filter((setting) => setting.group === "header"));
        const backup = {
          format: "schlote-dfq-settings",
          version: 4,
          exportedAt: new Date().toISOString(),
          selectedPartId,
          parts,
          dfqSettings,
          dfqTypeSettings,
          characteristicTypeK2009,
          filenameTemplate,
          pdfFilenameTemplate,
          pdfHeaderTitle,
          pdfHeaderSubtitle,
          dfqParentPath,
          dfqSubfolderName,
          operators,
          generateDfq,
          generatePdf,
          theme: document.body.dataset.theme === "dark" ? "dark" : "light",
          palette: document.body.dataset.palette || "teal",
          adminName: typeof getAdminName === "function" ? getAdminName() : ""
        };
        const content = JSON.stringify(backup, null, 2);
        const now = new Date();
        const pad2 = (number) => String(number).padStart(2, "0");
        const timestamp = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}_${pad2(now.getHours())}-${pad2(now.getMinutes())}-${pad2(now.getSeconds())}-${String(now.getMilliseconds()).padStart(3, "0")}`;
        const filename = t("plancheck-zaloha-{0}.json", timestamp);
        if (window.electronAPI?.saveBackup) {
          const savedPath = await window.electronAPI.saveBackup(filename, content);
          backupStatus.textContent = t("Záloha byla stažena do: {0}", savedPath);
          showSettingsSaveToast(t("Záloha byla vytvořena."));
        } else {
          const blob = new Blob([content], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = filename;
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          backupStatus.textContent = t("Záloha {0} dílů, {1} obsluh a nastavení DFQ/PDF byla stažena.", parts.length, operators.length);
          showSettingsSaveToast(t("Záloha byla stažena."));
        }
        backupStatus.className = "hint success";
        } catch (error) {
        backupStatus.textContent = t("Zálohu se nepodařilo vytvořit: {0}", error.message);
        backupStatus.className = "hint error";
        showSettingsSaveToast(t("Zálohu se nepodařilo vytvořit."), true);
        }
      })();
    });

    async function refreshBackupDirectory() {
      const input = document.querySelector("#backup-directory");
      if (window.electronAPI?.getBackupDirectory) {
        input.value = await window.electronAPI.getBackupDirectory();
      } else {
        input.value = t("Výchozí složka stažení prohlížeče");
      }
    }

    document.querySelector("#choose-backup-directory").addEventListener("click", async () => {
      try {
        if (!window.electronAPI?.selectBackupDirectory) {
          throw new Error(t("Výběr složky záloh je dostupný po spuštění aplikace v Electronu."));
        }
        await window.electronAPI.selectBackupDirectory(document.querySelector("#backup-directory").value);
        await refreshBackupDirectory();
        backupStatus.textContent = t("Složka pro zálohy byla nastavena.");
        backupStatus.className = "hint success";
        showSettingsSaveToast(t("Složka pro zálohy byla uložena."));
      } catch (error) {
        backupStatus.textContent = error.message;
        backupStatus.className = "hint error";
        showSettingsSaveToast(t("Složku záloh se nepodařilo uložit."), true);
      }
    });

    document.querySelector("#reset-backup-directory").addEventListener("click", async () => {
      try {
        if (!window.electronAPI?.resetBackupDirectory) {
          throw new Error(t("Výchozí složku lze nastavit po spuštění aplikace v Electronu."));
        }
        const defaultPath = await window.electronAPI.resetBackupDirectory();
        await refreshBackupDirectory();
        backupStatus.textContent = t("Zálohy se budou ukládat do výchozí složky: {0}", defaultPath);
        backupStatus.className = "hint success";
        showSettingsSaveToast(t("Obnovena výchozí složka záloh."));
      } catch (error) {
        backupStatus.textContent = error.message;
        backupStatus.className = "hint error";
      }
    });

    refreshBackupDirectory().catch(() => {});

    async function refreshMeasurementsDirectory() {
      const input = document.querySelector("#measurements-directory");
      if (window.electronAPI?.getMeasurementsDirectory) {
        input.value = await window.electronAPI.getMeasurementsDirectory();
      } else {
        input.value = t("V prohlížeči se měření ukládají lokálně (localStorage).");
      }
      const info = document.querySelector("#history-archive-info");
      if (info && window.electronAPI?.getMeasurementsDirectory) {
        info.textContent = t("Měření se ukládají do složky: {0}", await window.electronAPI.getMeasurementsDirectory());
      }
    }

    document.querySelector("#choose-measurements-directory").addEventListener("click", async () => {
      try {
        if (!window.electronAPI?.selectDirectory) {
          throw new Error(t("Výběr složky je dostupný po spuštění aplikace v Electronu."));
        }
        const current = document.querySelector("#measurements-directory").value;
        const selected = await window.electronAPI.selectDirectory("measurements", current);
        if (!selected) {
          return;
        }
        await refreshMeasurementsDirectory();
        backupStatus.textContent = t("Složka archivu měření byla nastavena.");
        backupStatus.className = "hint success";
        showSettingsSaveToast(t("Složka archivu měření byla uložena."));
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }
        backupStatus.textContent = error.message;
        backupStatus.className = "hint error";
        showSettingsSaveToast(t("Složku archivu měření se nepodařilo uložit."), true);
      }
    });

    document.querySelector("#reset-measurements-directory").addEventListener("click", async () => {
      try {
        if (!window.electronAPI?.clearDirectory) {
          throw new Error(t("Výchozí složku lze obnovit po spuštění aplikace v Electronu."));
        }
        await window.electronAPI.clearDirectory("measurements");
        await refreshMeasurementsDirectory();
        backupStatus.textContent = t("Archiv měření se bude ukládat do výchozí složky Dokumenty/PlanCheck/measurements.");
        backupStatus.className = "hint success";
        showSettingsSaveToast(t("Obnovena výchozí složka archivu měření."));
      } catch (error) {
        backupStatus.textContent = error.message;
        backupStatus.className = "hint error";
      }
    });

    refreshMeasurementsDirectory().catch(() => {});

    const backupFileInput = document.querySelector("#settings-backup-file");
    document.querySelector("#import-settings").addEventListener("click", () => {
      backupFileInput.value = "";
      backupFileInput.click();
    });

    backupFileInput.addEventListener("change", async () => {
      backupStatus.className = "hint";
      const file = backupFileInput.files?.[0];
      if (!file) {
        return;
      }
      try {
        if (file.size > 10 * 1024 * 1024) {
          throw new Error(t("Soubor zálohy je příliš velký (maximum je 10 MB)."));
        }
        const imported = JSON.parse(await file.text());
        if (imported.format === "schlote-part-draft" && imported.version === 1) {
          if (!imported.part || typeof imported.part !== "object" || Array.isArray(imported.part)) {
            throw new Error(t("Soubor neobsahuje platnou předpřípravu dílu."));
          }
          const draftPart = imported.part;
          if (typeof draftPart.id !== "string" || !draftPart.id ||
              typeof draftPart.name !== "string" || !draftPart.name.trim() ||
              !draftPart.header || typeof draftPart.header !== "object" || Array.isArray(draftPart.header) ||
              !Array.isArray(draftPart.characteristics)) {
            throw new Error(t("Předpříprava dílu má neplatný formát."));
          }
          migrateCharacteristicUnits(draftPart);
          migrateCharacteristicNominal(draftPart.characteristics);
          if (!headerFields.every(([key]) => typeof draftPart.header[key] === "string") ||
              !draftPart.characteristics.every((characteristic) =>
                characteristic && typeof characteristic === "object" && characteristicFields.every(([key]) => typeof characteristic[key] === "string")
              )) {
            throw new Error(t("Předpříprava dílu neobsahuje všechna požadovaná pole."));
          }
          draftPart.name = safeLine(draftPart.name, t("Označení dílu"));
          draftPart.dmcSample = typeof draftPart.dmcSample === "string" ? safeLine(draftPart.dmcSample, t("Vzorový DMC kód")) : "";
          for (const [key, label] of headerFields) {
            draftPart.header[key] = safeLine(draftPart.header[key], label);
          }
          validateCharacteristics(draftPart.characteristics);
          const replacing = parts.some((part) => part.id === draftPart.id);
          if (!window.confirm(replacing
            ? t("Předpříprava obsahuje díl „{0}“. Nahrazením se aktualizují jeho nastavení; ostatní díly zůstanou zachované. Pokračovat?", draftPart.name)
            : t("Přidat nový díl „{0}“?", draftPart.name))) {
            backupStatus.textContent = t("Import předpřípravy byl zrušen.");
            return;
          }
          const nextParts = replacing
            ? parts.map((part) => part.id === draftPart.id ? draftPart : part)
            : [...parts, draftPart];
          persistParts(nextParts, draftPart.id);
          parts = nextParts;
          selectedPartId = draftPart.id;
          editedPartId = draftPart.id;
          renderOperatorList();
          renderPartOptions();
          renderPartHeaderFields();
          renderCharacteristics(true);
          renderMeasurements();
          renderSettings();
          backupStatus.textContent = replacing
            ? t("Díl „{0}“ byl aktualizován.", draftPart.name)
            : t("Nový díl „{0}“ byl přidán.", draftPart.name);
          backupStatus.className = "hint success";
          backupFileInput.value = "";
          return;
        }

        const backup = validateBackup(imported);
        if (!window.confirm(t("Importovat {0} dílů a {1} obsluh? Stávající nastavení včetně hodnot K2009, podsložky a názvů souborů DFQ/PDF budou nahrazena.", backup.parts.length, backup.operators.length))) {
          backupStatus.textContent = t("Import zálohy byl zrušen.");
          return;
        }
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
        if (targetDirectory) {
          showSelectedDfqDirectoryStatus(targetDirectory);
        }
        document.querySelector("#dfq-filename-template").value = filenameTemplate;
        document.querySelector("#pdf-filename-template").value = pdfFilenameTemplate;
        document.querySelector("#pdf-header-title").value = displayPdfHeaderText(pdfHeaderTitle);
        document.querySelector("#pdf-header-subtitle").value = displayPdfHeaderText(pdfHeaderSubtitle);
        document.querySelector("#dfq-parent-path").value = dfqParentPath;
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
        if (backup.adminName !== undefined) {
          const adminNameInput = document.querySelector("#admin-name-input");
          if (adminNameInput) adminNameInput.value = backup.adminName;
        }
        editedPartId = selectedPartId;
        if (typeof readMeasurementDrafts === "function" && typeof writeMeasurementDrafts === "function") {
          const validPartIds = new Set(parts.map((entry) => entry.id));
          const existingDrafts = readMeasurementDrafts();
          const cleanedDrafts = Object.fromEntries(
            Object.entries(existingDrafts).filter(([id]) => validPartIds.has(id))
          );
          writeMeasurementDrafts(cleanedDrafts);
        }
        form.elements.serialNumber.value = "";
        renderOperatorList();
        renderPartOptions();
        renderPartHeaderFields();
        renderCharacteristics(true);
        renderMeasurements();
        renderSettings();
        backupStatus.textContent = t("Záloha {0} dílů, {1} obsluh a nastavení DFQ/PDF byla importována.", parts.length, operators.length);
        backupStatus.className = "hint success";
      } catch (error) {
        backupStatus.textContent = t("Zálohu se nepodařilo importovat: {0}", error.message);
        backupStatus.className = "hint error";
      } finally {
        backupFileInput.value = "";
      }
    });

    document.querySelector("#serial-number").addEventListener("keydown", (event) => {
      if (event.key !== "Enter") {
        return;
      }
      event.preventDefault();
      const serialInput = event.currentTarget;
      const rawValue = serialInput.value;
      lastAutoSwitchedDmcSerial = "";
      if (isScannerModeEnabled() || /[|;\t]/.test(rawValue)) {
        const parsed = PlanCheckCore.parseBarcodePayload(rawValue, parts, {
          allowDmcMatch: isScannerModeEnabled(),
          currentPartId: selectedPartId
        });
        const switchedPart = Boolean(parsed.matchedPartId && parsed.matchedPartId !== selectedPartId);
        if (switchedPart) {
          const previousDraftSerial = (typeof preScanSerialSnapshot !== "undefined" && preScanSerialSnapshot.partId === selectedPartId)
            ? preScanSerialSnapshot.serial
            : (readMeasurementDrafts()[selectedPartId]?.serialNumber ?? "");
          serialInput.value = previousDraftSerial;
          saveMeasurementDraft(selectedPartId);
          selectedPartId = parsed.matchedPartId;
          editedPartId = selectedPartId;
          persistParts();
          renderPartOptions();
          renderPartHeaderFields();
          renderCharacteristics(true);
          renderMeasurements();
          serialInput.value = rawValue;
        }
        if (parsed.partMatchedOnly) {
          serialInput.value = "";
          if (typeof preScanSerialSnapshot !== "undefined") {
            preScanSerialSnapshot = { partId: selectedPartId, serial: "" };
          }
          saveMeasurementDraft(selectedPartId);
          status.className = "hint";
          status.textContent = t("Vybrán díl „{0}“ podle čtečky. Naskenujte sériové číslo.", parsed.matchedPartName);
          schedulePdfPreviewRefresh();
          serialInput.focus();
          return;
        }
        if (parsed.matchedPartId) {
          serialInput.value = parsed.serialNumber;
          if (typeof preScanSerialSnapshot !== "undefined") {
            preScanSerialSnapshot = { partId: selectedPartId, serial: parsed.serialNumber };
          }
          if (parsed.matchedByDmc) {
            lastAutoSwitchedDmcSerial = parsed.serialNumber;
          }
          saveMeasurementDraft(selectedPartId);
          status.className = "hint";
          status.textContent = parsed.matchedByDmc
            ? t("Díl „{0}“ byl automaticky vybrán podle vzorového DMC kódu. V případě potřeby můžete díl přepnout ručně.", parsed.matchedPartName)
            : t("Vybrán díl „{0}“ a načteno sériové číslo ze čtečky.", parsed.matchedPartName);
          schedulePdfPreviewRefresh();
        }
      }
      const firstField = measurements.querySelector('[name^="value-"]');
      if (firstField?.tagName === "SELECT") {
        firstField.closest?.(".measurement")?.querySelector(".binary-choice-ok")?.focus();
      } else {
        firstField?.focus();
      }
    });

    let isSubmittingMeasurement = false;

    async function hasDuplicateSerialInHistory(partId, serialNumber) {
      const targetSerial = String(serialNumber || "").trim().toLowerCase();
      if (!partId || !targetSerial) return false;
      try {
        if (window.electronAPI?.hasDuplicateMeasurement) {
          return Boolean(await window.electronAPI.hasDuplicateMeasurement(partId, targetSerial));
        }
        if (window.electronAPI?.listMeasurements) {
          const response = await window.electronAPI.listMeasurements();
          return (response?.items || []).some(
            (item) => item.partId === partId && String(item.serialNumber || "").trim().toLowerCase() === targetSerial
          );
        }
        if (typeof loadLocalMeasurementArchive === "function") {
          return loadLocalMeasurementArchive().some(
            (record) => record.partId === partId && String(record.serialNumber || "").trim().toLowerCase() === targetSerial
          );
        }
      } catch {
        // Chyba čtení archivu nesmí zablokovat uložení měření.
      }
      return false;
    }

    function focusFirstInvalidMeasurementField() {
      const serialEl = form.elements.serialNumber;
      if (serialEl && !serialEl.value.trim()) {
        serialEl.focus();
        return;
      }
      const fields = [...measurements.querySelectorAll('[name^="value-"]')];
      const missing = fields.find((input) => !input.value.trim());
      if (missing) {
        if (missing.tagName === "SELECT") {
          missing.closest?.(".measurement")?.querySelector(".binary-choice-ok")?.focus();
        } else {
          missing.focus();
        }
      }
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSubmittingMeasurement) {
        return;
      }
      window.clearTimeout(statusTimeout);
      status.className = "";
      status.textContent = "";
      const submitBtn = form.querySelector('button[type="submit"]');
      const partSelectEl = document.querySelector("#part-select");
      const clearBtn = document.querySelector("#clear-measurement-form");
      const dfqSubfolderNameForOutput = dfqSubfolderName;
      let dfqSaved = false;
      let pdfSaved = false;
      let exportStarted = false;
      isSubmittingMeasurement = true;
      if (submitBtn) submitBtn.disabled = true;
      if (partSelectEl) partSelectEl.disabled = true;
      if (clearBtn) clearBtn.disabled = true;
      try {
        const part = currentPart();
        if (!part) {
          throw new Error(t("Nejprve založte díl v Nastavení → Díly."));
        }
        if (operators.length === 0) {
          throw new Error(t("Přidejte alespoň jednu obsluhu v Nastavení → Obsluha."));
        }
        const validatedCharacteristics = structuredClone(part.characteristics);
        validateCharacteristics(validatedCharacteristics);
        const header = {
          ...readHeaderValues(),
          partName: part.header?.partName || part.name || ""
        };
        const rows = readMeasurements();
        const nokRows = rows.filter((row) => measurementRowOk(row) === false);
        if (nokRows.length > 0) {
          const nokList = nokRows.map((row) => [row.number, row.name].filter(Boolean).join(" ")).join(", ");
          if (!window.confirm(t("Měření obsahuje nevyhovující hodnoty (NOK): {0}. Opravdu chcete měření uložit?", nokList))) {
            return;
          }
        }
        if (await hasDuplicateSerialInHistory(part.id, header.serialNumber)) {
          if (!window.confirm(t("Sériové číslo „{0}“ již pro tento díl existuje v historii. Chcete měření přesto uložit znovu?", header.serialNumber))) {
            return;
          }
        }
        exportStarted = true;
        const createdAt = new Date();
        const resultMessages = [];
        if (generateDfq) {
          validateSettings(dfqSettings);
          validateCharacteristicTypeK2009(characteristicTypeK2009);
          const content = createDfq(rows, createdAt, header);
          const dfqBlob = new Blob([encodeWindows1250(content)], { type: "application/octet-stream" });
          const dfqFilename = createDfqFilename(createdAt, header);
          const dfqSavedToDirectory = await saveToSelectedDirectory(
            dfqBlob,
            dfqFilename,
            targetDirectory,
            "dfq",
            dfqSubfolderNameForOutput
          );
          if (!dfqSavedToDirectory) {
            downloadBlob(dfqBlob, dfqFilename);
          }
          dfqSaved = true;
          const dfqDestination = dfqSavedToDirectory
            ? dfqSubfolderNameForOutput
              ? t("ve složce „{0}/{1}“", targetDirectory.name, dfqSubfolderNameForOutput)
              : t("ve složce „{0}“", targetDirectory.name)
            : t("stažen");
          resultMessages.push(t("Soubor DFQ byl {0}.", dfqDestination));
        } else {
          resultMessages.push(t("Generování souboru DFQ je vypnuté."));
        }
        if (generatePdf) {
          validateFilenameTemplate(pdfFilenameTemplate, "PDF");
          const pdfBlob = await createPdf(rows, createdAt, header);
          const pdfFilename = createPdfFilename(createdAt, header);
          const pdfSavedToDirectory = await saveToSelectedDirectory(pdfBlob, pdfFilename, pdfTargetDirectory, "pdf");
          if (!pdfSavedToDirectory) {
            downloadBlob(pdfBlob, pdfFilename);
          }
          pdfSaved = true;
          const pdfDestination = pdfSavedToDirectory ? t("ve složce „{0}“", pdfTargetDirectory.name) : t("stažen");
          resultMessages.push(t("Protokol PDF byl {0}.", pdfDestination));
        } else {
          resultMessages.push(t("Generování protokolu PDF je vypnuté."));
        }
        let archiveFailed = false;
        try {
          const record = {
            version: 1,
            savedAt: createdAt.toISOString(),
            partId: part.id,
            partName: part.name,
            header: { ...part.header },
            operator: header.operator,
            serialNumber: header.serialNumber,
            characteristics: validatedCharacteristics.map((characteristic) => ({
              number: characteristic.number,
              name: characteristic.name,
              measuredQuantity: characteristic.measuredQuantity,
              characteristicType: characteristic.characteristicType,
              class: characteristic.class,
              unit: characteristic.unit,
              lowerLimit: characteristic.lowerLimit,
              upperLimit: characteristic.upperLimit,
              nominalValue: characteristic.nominalValue,
              cpkTarget: characteristic.characteristicType === BINARY_CHARACTERISTIC_TYPE
                ? ""
                : normalizeCpkTarget(characteristic.cpkTarget)
            })),
            results: rows.map((row) => ({
              index: row.index,
              number: row.number,
              name: row.name,
              value: row.value,
              rawValue: row.rawValue,
              ok: measurementRowOk(row)
            }))
          };
          if (window.electronAPI?.saveMeasurement) {
            await window.electronAPI.saveMeasurement(record);
          } else {
            archiveMeasurementLocal(record);
          }
          resultMessages.push(t("Měření je uloženo v historii."));
        } catch (archiveError) {
          archiveFailed = true;
          resultMessages.push(t("Historii se nepodařilo uložit: {0}", archiveError.message));
        }
        clearMeasurementDraft(part.id);
        lastAutoSwitchedDmcSerial = "";
        if (selectedPartId === part.id) {
          if (typeof preScanSerialSnapshot !== "undefined") {
            preScanSerialSnapshot = { partId: part.id, serial: "" };
          }
          form.elements.serialNumber.value = "";
          for (const input of measurements.querySelectorAll('[name^="value-"]')) {
            input.value = "";
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
          schedulePdfPreviewRefresh();
          form.elements.serialNumber.focus();
        }
        status.className = archiveFailed ? "error" : "success";
        status.textContent = t("Výsledky byly uloženy. {0}", resultMessages.join(" "));
        statusTimeout = window.setTimeout(() => {
          status.textContent = "";
          status.className = "";
        }, archiveFailed ? 10000 : 6000);
      } catch (error) {
        status.className = "error";
        if (!exportStarted) {
          status.textContent = error.message;
          focusFirstInvalidMeasurementField();
        } else {
          status.textContent = dfqSaved || pdfSaved
            ? t("Část výstupních souborů byla uložena, ale další krok se nezdařil: {0}", error.message)
            : t("Soubory DFQ/PDF se nepodařilo vytvořit nebo uložit: {0}", error.message);
        }
      } finally {
        isSubmittingMeasurement = false;
        if (partSelectEl) partSelectEl.disabled = false;
        if (clearBtn) clearBtn.disabled = false;
        if (submitBtn) updateMeasurementAvailability();
      }
    });

