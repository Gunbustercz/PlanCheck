"use strict";

const rawFs = process.versions.electron ? require("original-fs") : require("node:fs");
const fs = rawFs.promises;
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");

const MANIFEST = "portable-manifest.json";

async function hashFile(filename) {
  const hash = crypto.createHash("sha256");
  const stream = rawFs.createReadStream(filename);
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest("hex");
}

async function filesIn(root, relative = "") {
  const result = [];
  for (const entry of await fs.readdir(path.join(root, relative), { withFileTypes: true })) {
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink() || (!entry.isFile() && !entry.isDirectory())) {
      throw new Error(`Unsupported file or link: ${name}`);
    }
    if (entry.isDirectory()) result.push(...await filesIn(root, name));
    else result.push(name);
  }
  return result;
}

async function makeManifest(root) {
  const files = {};
  for (const name of (await filesIn(root)).sort()) {
    if (name !== MANIFEST) files[name] = await hashFile(path.join(root, name));
  }
  return { version: 1, files };
}

async function readManifest(root) {
  const manifest = JSON.parse(await fs.readFile(path.join(root, MANIFEST), "utf8"));
  if (manifest.version !== 1 || !manifest.files || Array.isArray(manifest.files) ||
      typeof manifest.files !== "object") {
    throw new Error("Invalid portable manifest");
  }
  const files = new Map();
  for (const [name, hash] of Object.entries(manifest.files)) {
    const parts = name.split("/");
    if (!name || parts.some((part) => !part || part === "." || part === ".." ||
      /[<>:"\\|?*\u0000-\u001f]/.test(part) || /[. ]$/.test(part) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) ||
      !/^[a-f0-9]{64}$/.test(hash) || files.has(name.toLowerCase()) ||
      name.toLowerCase() === MANIFEST.toLowerCase()) {
      throw new Error(`Invalid portable manifest entry: ${name}`);
    }
    files.set(name.toLowerCase(), { name, hash });
  }
  return files;
}

async function validateSource(root, executableName) {
  const manifest = await readManifest(root);
  const files = await filesIn(root);
  const seen = new Set();
  for (const name of files) {
    const key = name.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate update file: ${name}`);
    seen.add(key);
    if (name === MANIFEST) continue;
    const entry = manifest.get(key);
    if (!entry || entry.name !== name || await hashFile(path.join(root, name)) !== entry.hash) {
      throw new Error(`Update file verification failed: ${name}`);
    }
  }
  if (files.length !== manifest.size + 1 ||
      !manifest.has(executableName.toLowerCase()) ||
      !manifest.has("portable.marker") || !manifest.has("resources/app.asar")) {
    throw new Error("The portable update is incomplete");
  }
  return manifest;
}

async function ensureSafeReplacement(root, sourceManifest) {
  const oldManifest = await readManifest(root);
  const currentFiles = await filesIn(root);
  const seen = new Set();
  for (const name of currentFiles) {
    const key = name.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate existing file: ${name}`);
    seen.add(key);
    if (key === MANIFEST.toLowerCase() || !sourceManifest.has(key)) continue;
    const old = oldManifest.get(key);
    if (!old || await hashFile(path.join(root, name)) !== old.hash) {
      throw new Error(`A user or modified file conflicts with the update: ${name}`);
    }
  }
}

async function verifyCopy(source, destination) {
  const original = (await filesIn(source)).sort();
  const copy = (await filesIn(destination)).sort();
  if (JSON.stringify(original) !== JSON.stringify(copy)) throw new Error("Backup copy is incomplete");
  for (const name of original) {
    if (await hashFile(path.join(source, name)) !== await hashFile(path.join(destination, name))) {
      throw new Error(`Backup copy verification failed: ${name}`);
    }
  }
}

async function verifyPreserved(backup, updated, manifest, removedFiles = new Set()) {
  for (const name of await filesIn(backup)) {
    const key = name.toLowerCase();
    if (key === MANIFEST.toLowerCase() || manifest.has(key) || removedFiles.has(key)) continue;
    if (await hashFile(path.join(backup, name)) !== await hashFile(path.join(updated, name))) {
      throw new Error(`User file verification failed: ${name}`);
    }
  }
}

async function waitForExit(pid) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === "ESRCH" || error.code === "EPERM") return;
      throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("The previous application did not exit");
}

async function launchAndWait(executable, version, readyPath, cleanupDirectory) {
  const argument = Buffer.from(JSON.stringify({
    version, readyPath, cleanupDirectory, helperPid: process.pid
  })).toString("base64");
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(executable, [`--portable-update-ready=${argument}`], {
    cwd: path.dirname(executable),
    detached: true,
    stdio: "ignore",
    env
  });
  let spawnError;
  child.on("error", (error) => { spawnError = error; });
  for (let attempt = 0; attempt < 120; attempt++) {
    if (spawnError) throw spawnError;
    try {
      if (await fs.readFile(readyPath, "utf8") === version) {
        child.unref();
        return child;
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`The updated application exited (${child.exitCode ?? child.signalCode})`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  child.kill();
  await new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once("exit", resolve);
    setTimeout(resolve, 10000).unref();
  });
  throw new Error("The updated application did not confirm startup");
}

async function renameWithRetry(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(from, to);
      return;
    } catch (error) {
      if (attempt >= 19 || !["EBUSY", "EPERM", "EACCES"].includes(error.code)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

async function removeEmptyParents(filePath, stopDir) {
  let dir = path.dirname(filePath);
  const resolvedStop = path.resolve(stopDir);
  while (path.resolve(dir) !== resolvedStop) {
    try {
      const entries = await fs.readdir(dir);
      if (entries.length > 0) break;
      await fs.rmdir(dir);
      dir = path.dirname(dir);
    } catch {
      break;
    }
  }
}

async function applyUpdate({ root, source, executableName, version, pid, cleanupDirectory }, hooks = {}) {
  const resolvedRoot = path.resolve(root);
  const resolvedSource = path.resolve(source);
  const relativeSource = path.relative(resolvedRoot, resolvedSource);
  const relativeRoot = path.relative(resolvedSource, resolvedRoot);
  if (resolvedRoot === path.parse(resolvedRoot).root || !relativeSource ||
      (!relativeSource.startsWith(`..${path.sep}`) && relativeSource !== ".." && !path.isAbsolute(relativeSource)) ||
      (!relativeRoot.startsWith(`..${path.sep}`) && relativeRoot !== ".." && !path.isAbsolute(relativeRoot))) {
    throw new Error("The update source and application folder must be separate, and the application cannot be in a drive root");
  }
  const rootStat = await fs.lstat(resolvedRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error("The application folder must be a regular directory");
  }
  if (pid) await waitForExit(pid);
  const sourceManifest = await validateSource(source, executableName);
  const oldManifest = await readManifest(root);
  await ensureSafeReplacement(root, sourceManifest);
  const workspace = await fs.mkdtemp(path.join(path.dirname(root), ".plancheck-update-"));
  const stage = path.join(workspace, "stage");
  const backup = path.join(workspace, "previous");
  const removedFiles = new Set();
  let originalMoved = false;
  let updatedMoved = false;
  let success = false;
  let cleanupError;
  try {
    await fs.cp(root, stage, { recursive: true, errorOnExist: true });
    await verifyCopy(root, stage);
    for (const name of await filesIn(source)) {
      const target = path.join(stage, name);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(path.join(source, name), target);
    }
    // Remove unmodified files from oldManifest that no longer exist in sourceManifest
    for (const [key, oldEntry] of oldManifest.entries()) {
      if (sourceManifest.has(key)) continue;
      const stageTarget = path.join(stage, oldEntry.name);
      try {
        const currentHash = await hashFile(stageTarget);
        if (currentHash === oldEntry.hash) {
          await fs.rm(stageTarget, { force: true });
          await removeEmptyParents(stageTarget, stage);
          removedFiles.add(key);
        }
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    await validateSourceSubset(stage, sourceManifest);
    await renameWithRetry(root, backup);
    originalMoved = true;
    await renameWithRetry(stage, root);
    updatedMoved = true;
    await ensureSafeReplacement(backup, sourceManifest);
    await verifyPreserved(backup, root, sourceManifest, removedFiles);
    await (hooks.launchAndWait || launchAndWait)(
      path.join(root, executableName), version, path.join(workspace, "ready"), cleanupDirectory
    );
    success = true;
  } catch (error) {
    if (originalMoved) {
      try {
        if (updatedMoved) await renameWithRetry(root, stage);
        await renameWithRetry(backup, root);
        originalMoved = false;
      } catch (rollbackError) {
        throw new Error(`${error.message}\nRollback failed: ${rollbackError.message}\nOriginal files: ${backup}`);
      }
    }
    throw error;
  } finally {
    if (success || !originalMoved) {
      try {
        await fs.rm(workspace, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch (error) {
        console.error(`Could not remove temporary update files at ${workspace}:`, error);
        if (success) cleanupError = `Update succeeded, but old files could not be removed: ${workspace}\n${error.message}`;
      }
    }
  }
  return { cleanupError };
}

async function validateSourceSubset(root, manifest) {
  for (const { name, hash } of manifest.values()) {
    if (await hashFile(path.join(root, name)) !== hash) {
      throw new Error(`Installed update verification failed: ${name}`);
    }
  }
}

module.exports = { MANIFEST, hashFile, makeManifest, validateSource, ensureSafeReplacement, launchAndWait, applyUpdate };
