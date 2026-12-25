"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { MANIFEST, hashFile, makeManifest } = require("../portable-update.cjs");

const root = path.resolve(__dirname, "..");
const unpacked = path.join(root, "dist", "win-unpacked");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const version = packageJson.version;
const folderName = `PlanCheck-portable-${packageJson.version}`;
const archivePath = path.join(root, "dist", `plancheck-portable-${packageJson.version}.zip`);

function createZipArchive(baseName, rootDir, baseDir) {
  const candidates = process.platform === "win32"
    ? [["py", ["-3"]], ["python", []], ["python3", []]]
    : [["python3", []], ["python", []]];
  const script = "import shutil, sys; shutil.make_archive(sys.argv[1], 'zip', sys.argv[2], sys.argv[3])";
  let lastError = null;
  for (const [command, prefixArgs] of candidates) {
    try {
      execFileSync(command, [...prefixArgs, "-c", script, baseName, rootDir, baseDir], { stdio: "inherit" });
      return;
    } catch (error) {
      if (error.code === "ENOENT") {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError || new Error("Python 3 je potřeba pro zabalení portable ZIP archivu.");
}

async function main() {
  if (!fs.existsSync(unpacked)) {
    throw new Error("Nejprve sestavte aplikaci příkazem npm run dist:win.");
  }
  const asarPath = path.join(unpacked, "resources", "app.asar");
  if (fs.existsSync(asarPath)) {
    const asar = require("@electron/asar");
    const unpackedPkg = JSON.parse(asar.extractFile(asarPath, "package.json").toString("utf8"));
    if (unpackedPkg.version !== version) {
      throw new Error(`dist/win-unpacked je verze ${unpackedPkg.version}, ale package.json má ${version}. Sestavte nejprve npm run dist:win.`);
    }
  }
  const temporaryFolder = fs.mkdtempSync(path.join(root, "dist", ".portable-build-"));
  const contents = path.join(temporaryFolder, folderName);
  try {
    fs.cpSync(unpacked, contents, { recursive: true });
    fs.writeFileSync(path.join(contents, "portable.marker"), "PlanCheck portable edition\n", "utf8");
    fs.writeFileSync(path.join(contents, MANIFEST), JSON.stringify(await makeManifest(contents), null, 2), "utf8");
    createZipArchive(archivePath.replace(/\.zip$/, ""), temporaryFolder, folderName);
    const safeArchive = path.join(root, "dist", `plancheck-portable-safe-${version}.zip`);
    fs.copyFileSync(archivePath, safeArchive);
    fs.writeFileSync(`${safeArchive}.sha256`, `${await hashFile(safeArchive)}\n`, "utf8");
    console.log(`Portable archiv: ${archivePath}`);
    console.log(`Bezpečný aktualizační archiv: ${safeArchive}`);
  } finally {
    fs.rmSync(temporaryFolder, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
