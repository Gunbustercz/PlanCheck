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

async function main() {
  if (!fs.existsSync(unpacked)) {
    throw new Error("Nejprve sestavte aplikaci příkazem npm run dist:win.");
  }
  const temporaryFolder = fs.mkdtempSync(path.join(root, "dist", ".portable-build-"));
  const contents = path.join(temporaryFolder, folderName);
  try {
    fs.cpSync(unpacked, contents, { recursive: true });
    fs.writeFileSync(path.join(contents, "portable.marker"), "PlanCheck portable edition\n", "utf8");
    fs.writeFileSync(path.join(contents, MANIFEST), JSON.stringify(await makeManifest(contents), null, 2), "utf8");
    execFileSync("python3", ["-c", [
      "import shutil",
      `shutil.make_archive(${JSON.stringify(archivePath.replace(/\.zip$/, ""))}, 'zip', ${JSON.stringify(temporaryFolder)}, ${JSON.stringify(folderName)})`
    ].join("; ")], { stdio: "inherit" });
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
