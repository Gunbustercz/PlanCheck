"use strict";

    const updateModal = document.querySelector("#update-modal");
    const updateModalMessage = document.querySelector("#update-modal-message");
    const updateProgress = document.querySelector("#update-progress");
    const updateProgressbar = document.querySelector("#update-progressbar");
    const updateProgressBar = document.querySelector("#update-progress-bar");
    const updateProgressLabel = document.querySelector("#update-progress-label");
    const downloadUpdateButton = document.querySelector("#download-update");
    const installUpdateButton = document.querySelector("#install-update");

    let portableUpdateInProgress = false;

    function formatMegabytes(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) {
        return "0 MB";
      }
      const value = new Intl.NumberFormat(PlanCheckI18n.locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
      }).format(bytes / (1024 * 1024));
      return `${value} MB`;
    }

    function openUpdateModal(message, { portable = false } = {}) {
      portableUpdateInProgress = portable;
      updateModalMessage.textContent = message;
      updateProgress.hidden = true;
      updateProgressBar.style.width = "0%";
      updateProgressbar.setAttribute("aria-valuenow", "0");
      updateProgressLabel.textContent = "";
      downloadUpdateButton.hidden = portable;
      installUpdateButton.hidden = true;
      installUpdateButton.textContent = t("Restartovat a nainstalovat");
      openAppModal(updateModal, document.querySelector("#close-update-modal"));
    }

    function setUpdateProgress(progress) {
      const percent = Math.max(0, Math.min(100, Number(progress?.percent) || 0));
      updateProgress.hidden = false;
      updateProgressBar.style.width = `${percent}%`;
      updateProgressbar.setAttribute("aria-valuenow", String(Math.round(percent)));
      updateProgressLabel.textContent = t(
        "Staženo {0} % ({1} z {2})",
        Math.round(percent),
        formatMegabytes(progress?.transferred),
        formatMegabytes(progress?.total)
      );
    }

    document.querySelector("#close-update-modal").addEventListener("click", () => {
      portableUpdateInProgress = false;
      closeAppModal(updateModal);
    });
    downloadUpdateButton.addEventListener("click", () => {
      downloadUpdateButton.hidden = true;
      updateModalMessage.textContent = t("Stahování aktualizace…");
      setUpdateProgress({ percent: 0, transferred: 0, total: 0 });
      Promise.resolve(window.electronAPI.downloadUpdate()).catch((error) => {
        updateModalMessage.textContent = t("Aktualizaci se nepodařilo stáhnout: {0}", error.message);
        downloadUpdateButton.hidden = false;
      });
    });
    installUpdateButton.addEventListener("click", () => {
      Promise.resolve(window.electronAPI.installUpdate()).then((result) => {
        if (result && result.status === "opened") {
          updateModalMessage.textContent = t("Instalační balíček Flatpak byl otevřen ve správci aplikací ({0}).", result.path);
          installUpdateButton.hidden = true;
        }
      }).catch((error) => {
        updateModalMessage.textContent = t("Aktualizaci se nepodařilo spustit: {0}", error.message);
      });
    });

    if (window.electronAPI?.onUpdateAvailable) {
      window.electronAPI.onUpdateAvailable((version) => {
        const updateStatus = document.querySelector("#update-status");
        updateStatus.className = "hint success";
        updateStatus.textContent = t("Je dostupná aktualizace {0}.", version);
        openUpdateModal(t("Je dostupná aktualizace na verzi {0}. Chcete ji stáhnout a nainstalovat?", version));
      });
      window.electronAPI.onUpdateProgress((progress) => {
        setUpdateProgress(progress);
      });
      window.electronAPI.onUpdateDownloaded((info) => {
        const updateStatus = document.querySelector("#update-status");
        updateStatus.className = "hint success";
        const isFlatpak = Boolean(info && info.flatpakPath);
        updateStatus.textContent = isFlatpak
          ? t("Aktualizace Flatpak byla stažena. Otevřete ji ve správci aplikací.")
          : t("Aktualizace byla stažena. Aplikace se restartuje.");
        updateModalMessage.textContent = isFlatpak
          ? t("Aktualizace Flatpak byla stažena do „{0}“. Otevřít ji nyní ve správci aplikací?", info.flatpakPath)
          : t("Aktualizace je stažená. Restartovat aplikaci a nainstalovat ji nyní?");
        updateProgress.hidden = false;
        updateProgressBar.style.width = "100%";
        updateProgressbar.setAttribute("aria-valuenow", "100");
        updateProgressLabel.textContent = t("Staženo 100 %.");
        downloadUpdateButton.hidden = true;
        installUpdateButton.textContent = isFlatpak ? t("Otevřít aktualizaci") : t("Restartovat a nainstalovat");
        installUpdateButton.hidden = false;
        openAppModal(updateModal, installUpdateButton);
      });
      window.electronAPI.onUpdateNone((version) => {
        const updateStatus = document.querySelector("#update-status");
        updateStatus.className = "hint";
        updateStatus.textContent = t("Používaná verze {0} je aktuální.", version);
      });
      window.electronAPI.onUpdateError((message) => {
        const updateStatus = document.querySelector("#update-status");
        updateStatus.className = "hint error";
        updateStatus.textContent = t("Aktualizaci se nepodařilo zkontrolovat: {0}", message);
        if (!updateModal.hidden) {
          updateModalMessage.textContent = t("Aktualizaci se nepodařilo stáhnout: {0}", message);
          downloadUpdateButton.hidden = portableUpdateInProgress;
        }
      });
    }
