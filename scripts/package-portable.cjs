"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const unpacked = path.join(root, "dist", "win-unpacked");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const version = packageJson.version;
const folderName = `PlanCheck-portable-${packageJson.version}`;
const archivePath = path.join(root, "dist", `plancheck-portable-${packageJson.version}.zip`);

if (!fs.existsSync(unpacked)) {
  throw new Error("Nejprve sestavte aplikaci příkazem npm run dist:win.");
}
fs.writeFileSync(path.join(unpacked, "portable.marker"), "PlanCheck portable edition\n", "utf8");
const temporaryFolder = path.join(root, "dist", folderName);
fs.rmSync(temporaryFolder, { recursive: true, force: true });
fs.cpSync(unpacked, temporaryFolder, { recursive: true });
execFileSync("python3", ["-c", [
  "import shutil",
  `shutil.make_archive(${JSON.stringify(archivePath.replace(/\.zip$/, ""))}, 'zip', ${JSON.stringify(path.join(root, "dist"))}, ${JSON.stringify(folderName)})`
].join("; ")], { stdio: "inherit" });
fs.rmSync(temporaryFolder, { recursive: true, force: true });
console.log(`Portable archiv: ${archivePath}`);
