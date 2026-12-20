"use strict";

(() => {
  const params = new URLSearchParams(window.location.search);
  const version = (params.get("v") || "").trim();
  const rawLang = (params.get("lang") || "").toLowerCase();
  const lang = rawLang.startsWith("de") ? "de" : rawLang.startsWith("en") ? "en" : "cs";

  const copy = {
    cs: {
      subtitle: "Kontrola měření a kvality",
      status: "Spouštění aplikace…"
    },
    en: {
      subtitle: "Measurement and quality control",
      status: "Starting application…"
    },
    de: {
      subtitle: "Mess- und Qualitätskontrolle",
      status: "Anwendung wird gestartet…"
    }
  }[lang];

  document.documentElement.lang = lang;

  const versionEl = document.querySelector("#splash-version");
  if (versionEl && version) {
    versionEl.textContent = `v${version}`;
  }
  const subtitleEl = document.querySelector("#splash-subtitle");
  if (subtitleEl) {
    subtitleEl.textContent = copy.subtitle;
  }
  const statusEl = document.querySelector("#splash-status");
  if (statusEl) {
    statusEl.textContent = copy.status;
  }
})();
