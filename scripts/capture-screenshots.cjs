"use strict";

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

if (!process.versions.electron) {
  const electronBinary = require("electron");
  const result = spawnSync(electronBinary, ["--no-sandbox", "--disable-gpu", __filename], {
    stdio: "inherit"
  });
  process.exit(result.status ?? 1);
}

const { app } = require("electron");
const repoRoot = path.resolve(__dirname, "..");
const outDir = path.join(repoRoot, "docs", "screenshots");
const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), "plancheck-shots-"));
const tempUserData = path.join(tempBase, "userdata");
const tempDocs = path.join(tempBase, "documents");
fs.mkdirSync(tempUserData, { recursive: true });
fs.mkdirSync(tempDocs, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

app.disableHardwareAcceleration();
app.setPath("userData", tempUserData);
app.setPath("documents", tempDocs);

const sampleParts = [
  {
    id: "part-demo-1",
    name: "12345-AB",
    header: {
      partName: "Hřídel 12345-AB",
      articleNumber: "ART-12345",
      drawingNumber: "VYK-12345",
      drawingRevision: "C",
      drawingStatus: "Uvolněno",
      operationSequence: "OP-10",
      firstIssueDate: "15.01.2026",
      changeDate: "20.12.2026",
      revisionStatus: "0",
      machineNumber: "CNC-04",
      machineName: "DMG MORI NLX",
      operator: "Novák Jan"
    },
    characteristics: [
      { number: "1", name: "Průměr otvoru Ø20", measuredQuantity: "Průměr", characteristicType: "Průměr", class: "A", unit: "mm", lowerLimit: "19.95", upperLimit: "20.05", nominalValue: "20.00", cpkTarget: "1.33" },
      { number: "2", name: "Drsnost povrchu", measuredQuantity: "Rz 6,3", characteristicType: "Drsnost", class: "B", unit: "µm", lowerLimit: "", upperLimit: "1.6", nominalValue: "0.8", cpkTarget: "1.33" },
      { number: "3", name: "Vizuální kontrola", measuredQuantity: "Rozměr OK / NOK", characteristicType: "Rozměr OK / NOK", class: "C", unit: "", lowerLimit: "", upperLimit: "", nominalValue: "", cpkTarget: "1.33" }
    ]
  }
];

let stage = 0;

function cleanupAndExit(code) {
  try {
    fs.rmSync(tempBase, { recursive: true, force: true });
  } catch {
    // Dočasný adresář uklidí OS.
  }
  app.exit(code);
}

async function capturePng(win, filename, width = 1280, height = 1000) {
  win.setContentSize(width, height);
  await new Promise((r) => setTimeout(r, 350));
  const image = await win.webContents.capturePage();
  const png = image.toPNG();
  fs.writeFileSync(path.join(outDir, filename), png);
  console.log("Captured", filename, `${image.getSize().width}x${image.getSize().height}`);
}

let attachedMainWin = false;

app.on("browser-window-created", (_event, win) => {
  win.webContents.on("did-finish-load", async () => {
    if (!win.webContents.getURL().includes("index.html")) {
      return;
    }
    if (!attachedMainWin) {
      attachedMainWin = true;
      win.setContentSize(1280, 1000);
    }
    try {
      await new Promise((r) => setTimeout(r, 700));
      if (stage === 0) {
        stage = 1;
        await win.webContents.executeJavaScript(`(() => {
          localStorage.setItem("schlote-dfq-parts-v1", ${JSON.stringify(JSON.stringify(sampleParts))});
          localStorage.setItem("schlote-dfq-parts-v1-selected", "part-demo-1");
          localStorage.setItem("schlote-dfq-operators-v1", JSON.stringify(["Novák Jan", "Svobodová Eva"]));
          localStorage.setItem("plancheck-setup-completed", "1");
          localStorage.setItem("plancheck-theme", "light");
          localStorage.setItem("plancheck-palette", "teal");
          localStorage.setItem("plancheck-language", "cs");
          window.location.reload();
        })()`);
        return;
      }
      if (stage === 1) {
        stage = 2;
        // Fill realistic measurement values (CS)
        await win.webContents.executeJavaScript(`(() => {
          document.getElementById("operator").value = "Novák Jan";
          document.getElementById("serial-number").value = "SN-0042";
          const inputs = [...document.querySelectorAll('#measurements [name^="value-"]')];
          if (inputs[0]) { inputs[0].value = "20.01"; inputs[0].dispatchEvent(new Event("input", { bubbles: true })); }
          if (inputs[1]) { inputs[1].value = "0.8"; inputs[1].dispatchEvent(new Event("input", { bubbles: true })); }
          if (inputs[2]) { inputs[2].value = "0"; inputs[2].dispatchEvent(new Event("input", { bubbles: true })); }
          document.getElementById("status").textContent = "";
          window.scrollTo(0, 0);
        })()`);
        await capturePng(win, "cs-measure.png", 1280, 1000);

        // Dark mode screenshot (CS)
        await win.webContents.executeJavaScript(`(() => {
          document.getElementById("toggle-theme").click();
          document.getElementById("settings-save-toast")?.classList.remove("visible");
          window.scrollTo(0, 0);
        })()`);
        await capturePng(win, "cs-dark.png", 1280, 1000);

        // Back to light mode + Settings screenshot (CS)
        await win.webContents.executeJavaScript(`(() => {
          document.getElementById("toggle-theme").click();
          document.getElementById("settings-save-toast")?.classList.remove("visible");
          document.getElementById("show-settings").click();
          window.scrollTo(0, 0);
        })()`);
        await capturePng(win, "cs-settings.png", 1280, 1000);

        // SPC Analysis screenshot (CS)
        await win.webContents.executeJavaScript(`(async () => {
          const vals = [20.002, 19.996, 20.008, 20.001, 19.992, 20.011, 20.004, 19.998, 20.014, 19.995, 20.003, 20.007];
          const part = ${JSON.stringify(sampleParts[0])};
          for (let i = 0; i < vals.length; i++) {
            const v = vals[i];
            await window.electronAPI.saveMeasurement({
              version: 1,
              savedAt: new Date(Date.now() - (vals.length - i) * 3600000).toISOString(),
              partId: part.id,
              partName: part.name,
              header: part.header,
              operator: i % 2 === 0 ? "Novák Jan" : "Svobodová Eva",
              serialNumber: "SN-" + String(101 + i),
              characteristics: part.characteristics,
              results: [
                { index: 1, number: "1", name: "Průměr otvoru Ø20", value: v.toFixed(3), rawValue: String(v), ok: true },
                { index: 2, number: "2", name: "Drsnost povrchu", value: "0.820", rawValue: "0.82", ok: true },
                { index: 3, number: "3", name: "Vizuální kontrola", value: "0", rawValue: "0", ok: true }
              ]
            });
          }
          document.getElementById("show-history").click();
          await new Promise((r) => setTimeout(r, 300));
          document.querySelector('[data-history-tab="analysis"]').click();
          await new Promise((r) => setTimeout(r, 350));
          window.scrollTo(0, 0);
        })()`);
        await capturePng(win, "cs-spc.png", 1280, 900);

        // PDF preview screenshot (CS)
        await win.webContents.executeJavaScript(`(async () => {
          document.getElementById("show-measurement").click();
          document.getElementById("show-pdf-preview").click();
          await new Promise((r) => setTimeout(r, 900));
        })()`);
        await capturePng(win, "cs-pdf.png", 1200, 1300);

        // Switch to EN
        await win.webContents.executeJavaScript(`(() => {
          document.getElementById("close-pdf-preview").click();
          localStorage.setItem("plancheck-language", "en");
          window.location.reload();
        })()`);
        return;
      }
      if (stage === 2) {
        stage = 3;
        await win.webContents.executeJavaScript(`(() => {
          document.getElementById("show-measurement").click();
          document.getElementById("operator").value = "Novák Jan";
          document.getElementById("serial-number").value = "SN-0042";
          const inputs = [...document.querySelectorAll('#measurements [name^="value-"]')];
          if (inputs[0]) { inputs[0].value = "20.01"; inputs[0].dispatchEvent(new Event("input", { bubbles: true })); }
          if (inputs[1]) { inputs[1].value = "0.8"; inputs[1].dispatchEvent(new Event("input", { bubbles: true })); }
          if (inputs[2]) { inputs[2].value = "0"; inputs[2].dispatchEvent(new Event("input", { bubbles: true })); }
          document.getElementById("status").textContent = "";
          window.scrollTo(0, 0);
        })()`);
        await capturePng(win, "en-measure.png", 1280, 1000);

        await win.webContents.executeJavaScript(`(() => {
          document.getElementById("show-settings").click();
          window.scrollTo(0, 0);
        })()`);
        await capturePng(win, "en-settings.png", 1280, 1000);

        await win.webContents.executeJavaScript(`(async () => {
          document.getElementById("show-measurement").click();
          document.getElementById("show-pdf-preview").click();
          await new Promise((r) => setTimeout(r, 900));
        })()`);
        await capturePng(win, "en-pdf.png", 1200, 1300);

        cleanupAndExit(0);
      }
    } catch (error) {
      console.error("Screenshot capture failed:", error);
      cleanupAndExit(1);
    }
  });
});

require(path.join(repoRoot, "main.cjs"));
