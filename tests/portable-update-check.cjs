"use strict";

const assert = require("node:assert/strict");
const fs = (process.versions.electron ? require("original-fs") : require("node:fs")).promises;
const os = require("node:os");
const path = require("node:path");
const { MANIFEST, makeManifest, applyUpdate } = require("../portable-update.cjs");

async function write(root, name, contents) {
  const filename = path.join(root, name);
  await fs.mkdir(path.dirname(filename), { recursive: true });
  await fs.writeFile(filename, contents);
}

async function fixture(root, version, additional = {}) {
  await write(root, "PlanCheck.exe", `exe-${version}`);
  await write(root, "portable.marker", "portable");
  await write(root, "resources/app.asar", `app-${version}`);
  for (const [name, contents] of Object.entries(additional)) await write(root, name, contents);
  await write(root, MANIFEST, JSON.stringify(await makeManifest(root)));
}

async function check() {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "plancheck-update-test-"));
  const root = path.join(parent, "installed");
  const source = path.join(parent, "source");
  const args = { root, source, executableName: "PlanCheck.exe", version: "2.0.0" };
  try {
    await fixture(root, "old", { "obsolete.dll": "old library" });
    await fixture(source, "new", { "new.dll": "new library" });
    await write(root, "zálohy/my backup.json", "important data");
    await write(root, ".hidden", "hidden data");
    await assert.rejects(() => applyUpdate({ ...args, source: parent }), /must be separate/);
    await assert.rejects(() => applyUpdate({ ...args, source: path.join(root, "nested") }), /must be separate/);
    const result = await applyUpdate(args, {
      launchAndWait: async (exe, version) => {
        assert.equal(await fs.readFile(exe, "utf8"), "exe-new");
        assert.equal(version, "2.0.0");
      }
    });
    assert.equal(result.cleanupError, undefined);
    assert.equal(await fs.readFile(path.join(root, "resources/app.asar"), "utf8"), "app-new");
    assert.equal(await fs.readFile(path.join(root, "zálohy/my backup.json"), "utf8"), "important data");
    assert.equal(await fs.readFile(path.join(root, ".hidden"), "utf8"), "hidden data");
    await assert.rejects(() => fs.access(path.join(root, "obsolete.dll")), { code: "ENOENT" });
    assert.deepEqual((await fs.readdir(parent)).sort(), ["installed", "source"]);

    await fixture(source, "later");
    await assert.rejects(() => applyUpdate(args, {
      launchAndWait: async () => { throw new Error("startup failed"); }
    }), /startup failed/);
    assert.equal(await fs.readFile(path.join(root, "PlanCheck.exe"), "utf8"), "exe-new");
    assert.equal(await fs.readFile(path.join(root, "zálohy/my backup.json"), "utf8"), "important data");
    assert.deepEqual((await fs.readdir(parent)).sort(), ["installed", "source"]);

    await write(root, "PlanCheck.exe", "modified user file");
    await assert.rejects(() => applyUpdate(args), /modified file conflicts/);
    assert.equal(await fs.readFile(path.join(root, "PlanCheck.exe"), "utf8"), "modified user file");
    await write(root, "PlanCheck.exe", "exe-new");

    await write(source, "resources/app.asar", "tampered");
    await assert.rejects(() => applyUpdate(args), /verification failed/);
    assert.equal(await fs.readFile(path.join(root, "resources/app.asar"), "utf8"), "app-new");

    await fixture(source, "later", { "zálohy/my backup.json": "conflicting update" });
    await assert.rejects(() => applyUpdate(args), /modified file conflicts/);
    assert.equal(await fs.readFile(path.join(root, "zálohy/my backup.json"), "utf8"), "important data");
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
}

check().then(() => {
  console.log("Kontrola portable aktualizace: OK");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
