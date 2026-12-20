"use strict";

const assert = require("node:assert/strict");
const core = require("../js/core.js");

async function runCoreChecks() {
  // 1. PIN validation, salting, hashing, and verification
  assert.equal(core.validatePinFormat("1234"), true);
  assert.equal(core.validatePinFormat("001234567890"), true);
  assert.equal(core.validatePinFormat("123"), false);
  assert.equal(core.validatePinFormat("1234567890123"), false);
  assert.equal(core.validatePinFormat("12a4"), false);

  const salt1 = core.generatePinSaltHex();
  const salt2 = core.generatePinSaltHex();
  assert.equal(salt1.length, 32);
  assert.notEqual(salt1, salt2, "Každé nastavení PINu musí použít jedinečnou sůl.");
  const hash = await core.hashPinWithSalt("2580", salt1);
  assert.equal(hash.length, 64);
  assert.equal(await core.verifyPinRecord("2580", { salt: salt1, hash }), true);
  assert.equal(await core.verifyPinRecord("2581", { salt: salt1, hash }), false);
  assert.equal(await core.verifyPinRecord("2580", { salt: salt2, hash }), false);
  assert.equal(await core.verifyPinRecord("abcd", { salt: salt1, hash }), false);

  // 2. Barcode / QR scanner payload parsing
  const parts = [
    { id: "p-1", name: "Hřídel A1", header: { partNumber: "DIL-100", program: "PRG-01" } },
    { id: "p-2", name: "Příruba B2", header: { partNumber: "DIL-200", program: "PRG-02" } }
  ];
  assert.deepEqual(core.parseBarcodePayload("DIL-200|SN-9981", parts), {
    matchedPartId: "p-2",
    matchedPartName: "Příruba B2",
    serialNumber: "SN-9981",
    partMatchedOnly: false
  });
  assert.deepEqual(core.parseBarcodePayload("dil-100;SN-001", parts), {
    matchedPartId: "p-1",
    matchedPartName: "Hřídel A1",
    serialNumber: "SN-001",
    partMatchedOnly: false
  });
  assert.deepEqual(core.parseBarcodePayload("PRG-02\tSN-555", parts), {
    matchedPartId: "p-2",
    matchedPartName: "Příruba B2",
    serialNumber: "SN-555",
    partMatchedOnly: false
  });
  assert.deepEqual(core.parseBarcodePayload("DIL-100", parts), {
    matchedPartId: "p-1",
    matchedPartName: "Hřídel A1",
    serialNumber: "",
    partMatchedOnly: true
  });
  assert.deepEqual(core.parseBarcodePayload("SN-ONLY-42", parts), {
    matchedPartId: null,
    matchedPartName: "",
    serialNumber: "SN-ONLY-42",
    partMatchedOnly: false
  });

  // 3. History CSV export (UTF-8 BOM, quoting, Excel formula injection defense)
  const csv = core.buildHistoryCsv([
    {
      savedAt: "2026-12-20T10:00:00.000Z",
      partName: "Díl; \"A\"",
      serialNumber: "=CMD('calc')",
      operator: "Jan Novák",
      allOk: true,
      results: [
        { number: "1", name: "Průměr", value: "10.050", rawValue: "10.05", ok: true },
        { number: "2", name: "Odchylka", value: "-0.250", rawValue: "-0.25", ok: true }
      ]
    },
    {
      savedAt: "2026-12-20T10:05:00.000Z",
      partName: "Díl B",
      serialNumber: "SN-02",
      operator: "+SUM(A1:A2)",
      allOk: false,
      results: [
        { number: "1", name: "Průměr", value: "12.500", rawValue: "12.5", ok: false }
      ]
    }
  ], { delimiter: ";" });
  assert.ok(csv.startsWith("\uFEFF"), "CSV musí začínat UTF-8 BOM pro Excel.");
  assert.ok(csv.includes('"Díl; ""A"""'), "CSV musí správně escapovat středník a uvozovky.");
  assert.ok(csv.includes("'=CMD('calc')"), "CSV musí neutralizovat vzorce začínající =.");
  assert.ok(csv.includes("'+SUM(A1:A2)"), "CSV musí neutralizovat vzorce začínající +.");
  assert.ok(csv.includes(";-0.25\r\n"), "Záporná čísla se nesmí přepisovat apostrofem.");

  // 4. SPC metrics (including one-sided tolerances)
  const spc = core.computeSpcMetrics([10.0, 10.2, 9.8, 10.1, 9.9], 9.0, 11.0);
  assert.equal(spc.n, 5);
  assert.ok(Math.abs(spc.average - 10.0) < 1e-9);
  const expectedCp = 2.0 / (6 * Math.sqrt(0.025));
  assert.ok(Math.abs(spc.cp - expectedCp) < 1e-9);
  assert.ok(Math.abs(spc.cpk - expectedCp) < 1e-9);
  const oneSided = core.computeSpcMetrics([0.4, 0.5, 0.6], NaN, 1.0);
  assert.equal(oneSided.cp, null);
  assert.ok(oneSided.cpk > 1);

  // 5. DFQ decimal formatting
  assert.equal(core.formatDfqDecimalCore("-0.0001"), "0.000");
  assert.equal(core.formatDfqDecimalCore("1,25"), "1.250");
  assert.equal(core.formatDfqDecimalCore("1e5"), null);
  assert.equal(core.formatDfqDecimalCore("9999999999999999"), null);

  console.log("Kontrola jádra (PlanCheckCore): OK");
}

runCoreChecks().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
