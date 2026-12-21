"use strict";

const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { bundle } = require("@malept/flatpak-bundler");

const APP_ID = "io.github.gunbustercz.PlanCheck";
const FLATPAK_BRANCH = "stable";
const RUNTIME_REPO_URL = "https://flathub.org/repo/flathub.flatpakrepo";

const repoRoot = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const version = pkg.version;
const flatpakCfg = pkg.build?.flatpak || {};
const distDir = path.join(repoRoot, "dist");
const appOutDir = path.join(distDir, "linux-unpacked");
const bundlePath = path.join(distDir, `plancheck-linux-${version}.flatpak`);
const sha256Path = `${bundlePath}.sha256`;

function unpackedMatchesVersion() {
  const exePath = path.join(appOutDir, "plancheck");
  const asarPath = path.join(appOutDir, "resources", "app.asar");
  if (!fs.existsSync(exePath) || !fs.existsSync(asarPath)) {
    return false;
  }
  try {
    const asar = require("@electron/asar");
    const rawPkg = asar.extractFile(asarPath, "package.json");
    const unpackedPkg = JSON.parse(rawPkg.toString("utf8"));
    if (unpackedPkg.version !== version) {
      console.log(`Unpacked Linux app is v${unpackedPkg.version}, expected v${version}; rebuilding...`);
      return false;
    }
    return true;
  } catch (error) {
    console.warn(`Could not verify unpacked app version (${error.message}); rebuilding...`);
    return false;
  }
}

function ensureUnpackedApp() {
  const exePath = path.join(appOutDir, "plancheck");
  if (unpackedMatchesVersion()) {
    return;
  }
  console.log("Building unpacked Linux Electron app...");
  const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
  execFileSync(npxCmd, ["electron-builder", "--linux", "dir", "--x64", "--publish", "never"], {
    cwd: repoRoot,
    stdio: "inherit"
  });
  if (!fs.existsSync(exePath)) {
    throw new Error(`Expected unpacked binary at ${exePath}`);
  }
}

function buildDesktopEntry() {
  const entry = pkg.build?.linux?.desktop?.entry || {};
  const lines = [
    "[Desktop Entry]",
    `Name=${entry.Name || pkg.build?.productName || "PlanCheck"}`,
    `Comment=${entry.Comment || pkg.description}`,
    ...(entry["Comment[en]"] ? [`Comment[en]=${entry["Comment[en]"]}`] : []),
    ...(entry["Comment[de]"] ? [`Comment[de]=${entry["Comment[de]"]}`] : []),
    "Exec=electron-wrapper %U",
    `Icon=${APP_ID}`,
    "Type=Application",
    `Categories=${entry.Categories || "Utility;Office;"}`,
    ...(entry.Keywords ? [`Keywords=${entry.Keywords}`] : []),
    `StartupWMClass=${entry.StartupWMClass || "PlanCheck"}`,
    `Terminal=${entry.Terminal || "false"}`
  ];
  return `${lines.join("\n")}\n`;
}

function prepareStageDir() {
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), "plancheck-flatpak-stage-"));
  const binDir = path.join(stageDir, "bin");
  const appsDir = path.join(stageDir, "share", "applications");
  const metainfoDir = path.join(stageDir, "share", "metainfo");
  const docDir = path.join(stageDir, "share", "doc", APP_ID);
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(appsDir, { recursive: true });
  fs.mkdirSync(metainfoDir, { recursive: true });
  fs.mkdirSync(docDir, { recursive: true });

  const wrapperPath = path.join(binDir, "electron-wrapper");
  const wrapperScript = [
    "#!/bin/sh",
    "",
    'export TMPDIR="$XDG_RUNTIME_DIR/app/$FLATPAK_ID"',
    "",
    'exec zypak-wrapper "plancheck" "$@"',
    ""
  ].join("\n");
  fs.writeFileSync(wrapperPath, wrapperScript, { mode: 0o755 });

  fs.writeFileSync(path.join(appsDir, `${APP_ID}.desktop`), buildDesktopEntry(), "utf8");

  const metainfoSrc = path.join(repoRoot, "build", "flatpak", `${APP_ID}.metainfo.xml`);
  if (!fs.existsSync(metainfoSrc)) {
    throw new Error(`Missing AppStream metainfo file: ${metainfoSrc}`);
  }
  const metainfoXml = fs.readFileSync(metainfoSrc, "utf8");
  if (!metainfoXml.includes(`<release version="${version}"`)) {
    console.warn(`Warning: ${path.basename(metainfoSrc)} does not list <release version="${version}">.`);
  }
  fs.writeFileSync(path.join(metainfoDir, `${APP_ID}.metainfo.xml`), metainfoXml, "utf8");

  for (const size of [64, 128, 256, 512]) {
    const iconSrc = path.join(repoRoot, "build", "flatpak", "icons", `${size}x${size}`, `${APP_ID}.png`);
    if (!fs.existsSync(iconSrc)) {
      throw new Error(`Missing Flatpak icon: ${iconSrc}`);
    }
    const iconDstDir = path.join(stageDir, "share", "icons", "hicolor", `${size}x${size}`, "apps");
    fs.mkdirSync(iconDstDir, { recursive: true });
    fs.copyFileSync(iconSrc, path.join(iconDstDir, `${APP_ID}.png`));
  }

  const licenseSrc = path.join(repoRoot, "LICENSE.txt");
  if (fs.existsSync(licenseSrc)) {
    fs.copyFileSync(licenseSrc, path.join(docDir, "copyright"));
  }

  return stageDir;
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

async function main() {
  ensureUnpackedApp();
  const stageDir = prepareStageDir();
  try {
    const manifest = {
      id: APP_ID,
      branch: flatpakCfg.branch || FLATPAK_BRANCH,
      command: "electron-wrapper",
      runtime: flatpakCfg.runtime || "org.freedesktop.Platform",
      runtimeVersion: flatpakCfg.runtimeVersion || "25.08",
      sdk: flatpakCfg.sdk || "org.freedesktop.Sdk",
      base: flatpakCfg.base || "org.electronjs.Electron2.BaseApp",
      baseVersion: flatpakCfg.baseVersion || "25.08",
      finishArgs: flatpakCfg.finishArgs || []
    };

    const buildOptions = {
      arch: "x86_64",
      bundlePath,
      baseFlatpakref: `app/${manifest.base}/x86_64/${manifest.baseVersion}`,
      runtimeFlatpakref: `runtime/${manifest.runtime}/x86_64/${manifest.runtimeVersion}`,
      sdkFlatpakref: `runtime/${manifest.sdk}/x86_64/${manifest.runtimeVersion}`,
      extraFlatpakBuildBundleArgs: [`--runtime-repo=${RUNTIME_REPO_URL}`],
      files: [
        [stageDir, "/"],
        [appOutDir, `/lib/${APP_ID}`]
      ],
      symlinks: [
        [`/lib/${APP_ID}/plancheck`, "/bin/plancheck"]
      ]
    };

    fs.mkdirSync(distDir, { recursive: true });
    console.log(`Bundling Flatpak ${APP_ID} (${manifest.branch}) -> ${bundlePath}`);
    await bundle(manifest, buildOptions);

    if (!fs.existsSync(bundlePath)) {
      throw new Error(`Flatpak bundle was not created at ${bundlePath}`);
    }

    const headerChunk = Buffer.alloc(256 * 1024);
    const fd = fs.openSync(bundlePath, "r");
    let bytesRead = 0;
    try {
      bytesRead = fs.readSync(fd, headerChunk, 0, headerChunk.length, 0);
    } finally {
      fs.closeSync(fd);
    }
    const headerSlice = headerChunk.subarray(0, bytesRead);
    for (const marker of ["appdata", "icon-64", "icon-128", "runtime-repo"]) {
      if (!headerSlice.includes(Buffer.from(marker))) {
        throw new Error(`Flatpak bundle is missing embedded "${marker}" metadata.`);
      }
    }
    console.log("Verified embedded Flatpak AppStream metadata (appdata, icon-64, icon-128, runtime-repo).");

    const digest = await sha256File(bundlePath);
    fs.writeFileSync(sha256Path, `${digest}\n`, "utf8");
    console.log(`Generated SHA-256: ${digest} -> ${path.basename(sha256Path)}`);
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("Flatpak build failed:", error);
  process.exit(1);
});
