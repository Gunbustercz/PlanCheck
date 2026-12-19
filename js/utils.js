"use strict";

    function safeLine(value, label) {
      const text = value.trim();
      if (/[\u0000-\u001f\u007f]/.test(text)) {
        throw new Error(t("Pole „{0}“ nesmí obsahovat řídicí znaky.", label));
      }
      return text;
    }

    function validateSettings(settings) {
      if (settings.length === 0) {
        throw new Error(t("Nastavení musí obsahovat alespoň jedno pole K."));
      }
      for (const setting of settings) {
        if (!/^K\d{4}(?:\/(?:\d+|\{i\}))?$/.test(setting.code)) {
          throw new Error(t("Neplatný kód pole K: {0}. Použijte např. K1201 nebo K2002/{i}.", setting.code));
        }
        if (setting.group === "header" && setting.code.includes("{i}")) {
          throw new Error(t("Kód hlavičky {0} nesmí obsahovat index {i}.", setting.code));
        }
        if (/[\u0000-\u001f\u007f]/.test(setting.value)) {
          throw new Error(t("Hodnota pole {0} nesmí obsahovat řídicí znaky.", setting.code));
        }
        if (/\{\{(?![a-zA-Z][a-zA-Z0-9]*\}\})/.test(setting.value)) {
          throw new Error(t("Neplatný zápis proměnné v poli {0}.", setting.code));
        }
      }
    }

