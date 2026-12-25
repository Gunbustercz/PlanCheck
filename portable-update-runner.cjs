"use strict";

const os = require("node:os");
const fs = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { applyUpdate } = require("./portable-update.cjs");

function notify(message) {
  if (process.platform !== "win32") {
    console.error(message);
    return;
  }
  const powershell = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const script = "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show($env:PLANCHECK_UPDATE_MESSAGE, 'PlanCheck') | Out-Null";
  const child = spawn(powershell, ["-NoProfile", "-Command", script], {
    cwd: os.tmpdir(),
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: { ...process.env, PLANCHECK_UPDATE_MESSAGE: message }
  });
  child.on("error", (error) => console.error("Could not display update error:", error));
  child.unref();
}

async function run() {
  const config = JSON.parse(await fs.readFile(process.argv[2], "utf8"));
  await fs.writeFile(path.join(config.cleanupDirectory, "helper-ready"), "ready", { flag: "wx" });
  try {
    const result = await applyUpdate(config);
    if (result.cleanupError) notify(result.cleanupError);
  } catch (error) {
    const message = config.language === "en"
      ? `The portable update could not be completed. ${error.message}`
      : config.language === "de"
        ? `Das Portable-Update konnte nicht abgeschlossen werden. ${error.message}`
        : `Portable aktualizaci se nepodařilo dokončit. ${error.message}`;
    await fs.writeFile(path.join(config.cleanupDirectory, "update-error.txt"), message, "utf8").catch(() => {});
    notify(message);
    const executable = path.join(config.root, config.executableName);
    try {
      await fs.access(executable);
      const cleanup = Buffer.from(JSON.stringify({
        cleanupDirectory: config.cleanupDirectory, helperPid: process.pid
      })).toString("base64");
      const env = { ...process.env };
      delete env.ELECTRON_RUN_AS_NODE;
      const child = spawn(executable, [`--portable-update-cleanup=${cleanup}`], {
        cwd: config.root,
        detached: true,
        stdio: "ignore",
        env
      });
      child.on("error", (spawnError) => notify(`${message}\n${spawnError.message}`));
      child.unref();
    } catch (restartError) {
      notify(`${message}\n${restartError.message}`);
    }
  }
}

run().catch((error) => notify(`PlanCheck update error: ${error.message}`));
