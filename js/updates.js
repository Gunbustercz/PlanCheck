"use strict";

    const updateModal = document.querySelector("#update-modal");
    const updateModalMessage = document.querySelector("#update-modal-message");
    const updateProgress = document.querySelector("#update-progress");
    const updateProgressbar = document.querySelector("#update-progressbar");
    const updateProgressBar = document.querySelector("#update-progress-bar");
    const updateProgressLabel = document.querySelector("#update-progress-label");
    const downloadUpdateButton = document.querySelector("#download-update");
    const installUpdateButton = document.querySelector("#install-update");

    function formatMegabytes(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) {
        return "0 MB";
      }
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function openUpdateModal(message) {
      updateModalMessage.textContent = message;
      updateProgress.hidden = true;
      updateProgressBar.style.width = "0%";
      updateProgressbar.setAttribute("aria-valuenow", "0");
      updateProgressLabel.textContent = "";
      downloadUpdateButton.hidden = false;
      installUpdateButton.hidden = true;
      updateModal.hidden = false;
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
      updateModal.hidden = true;
    });
    downloadUpdateButton.addEventListener("click", () => {
      downloadUpdateButton.hidden = true;
      updateModalMessage.textContent = t("Stahování aktualizace…");
      setUpdateProgress({ percent: 0, transferred: 0, total: 0 });
      window.electronAPI.downloadUpdate();
    });
    installUpdateButton.addEventListener("click", () => {
      window.electronAPI.installUpdate();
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
      window.electronAPI.onUpdateDownloaded(() => {
        const updateStatus = document.querySelector("#update-status");
        updateStatus.className = "hint success";
        updateStatus.textContent = t("Aktualizace byla stažena. Aplikace se restartuje.");
        updateModalMessage.textContent = t("Aktualizace je stažená. Restartovat aplikaci a nainstalovat ji nyní?");
        updateProgress.hidden = false;
        updateProgressBar.style.width = "100%";
        updateProgressbar.setAttribute("aria-valuenow", "100");
        updateProgressLabel.textContent = t("Staženo 100 %.");
        downloadUpdateButton.hidden = true;
        installUpdateButton.hidden = false;
        updateModal.hidden = false;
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
          downloadUpdateButton.hidden = false;
        }
      });
    }
