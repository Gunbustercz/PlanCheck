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

  // 2. Barcode / QR / DMC scanner payload parsing
  const parts = [
    { id: "p-1", name: "Hřídel A1", dmcSample: "04E103063R  260415000123A", header: { partNumber: "DIL-100", program: "PRG-01" } },
    { id: "p-2", name: "Příruba B2", dmcSample: "04E103064K  260415000991B", header: { partNumber: "DIL-200", program: "PRG-02" } },
    { id: "p-3", name: "Skříň C3", dmcSample: "P884120;L261220;S00045", header: { partNumber: "DIL-300", program: "PRG-03" } }
  ];
  assert.deepEqual(core.parseBarcodePayload("DIL-200|SN-9981", parts), {
    matchedPartId: "p-2",
    matchedPartName: "Příruba B2",
    serialNumber: "SN-9981",
    partMatchedOnly: false,
    matchedByDmc: false
  });
  assert.deepEqual(core.parseBarcodePayload("dil-100;SN-001", parts), {
    matchedPartId: "p-1",
    matchedPartName: "Hřídel A1",
    serialNumber: "SN-001",
    partMatchedOnly: false,
    matchedByDmc: false
  });
  assert.deepEqual(core.parseBarcodePayload("PRG-02\tSN-555", parts), {
    matchedPartId: "p-2",
    matchedPartName: "Příruba B2",
    serialNumber: "SN-555",
    partMatchedOnly: false,
    matchedByDmc: false
  });
  assert.deepEqual(core.parseBarcodePayload("DIL-100", parts), {
    matchedPartId: "p-1",
    matchedPartName: "Hřídel A1",
    serialNumber: "",
    partMatchedOnly: true,
    matchedByDmc: false
  });
  assert.deepEqual(core.parseBarcodePayload("SN-ONLY-42", parts), {
    matchedPartId: null,
    matchedPartName: "",
    serialNumber: "SN-ONLY-42",
    partMatchedOnly: false,
    matchedByDmc: false
  });
  // 2b. Sample DMC similarity matching (fixed-width automotive DMC, delimited DMC, substring, allowDmcMatch=false)
  assert.deepEqual(core.parseBarcodePayload("04E103063R  260418000567A", parts, { allowDmcMatch: true }), {
    matchedPartId: "p-1",
    matchedPartName: "Hřídel A1",
    serialNumber: "04E103063R  260418000567A",
    partMatchedOnly: false,
    matchedByDmc: true
  });
  assert.deepEqual(core.parseBarcodePayload("04E103064K  260419000777B", parts, { allowDmcMatch: true }), {
    matchedPartId: "p-2",
    matchedPartName: "Příruba B2",
    serialNumber: "04E103064K  260419000777B",
    partMatchedOnly: false,
    matchedByDmc: true
  });
  assert.deepEqual(core.parseBarcodePayload("P884120;L261221;S00099", parts, { allowDmcMatch: true }), {
    matchedPartId: "p-3",
    matchedPartName: "Skříň C3",
    serialNumber: "P884120;L261221;S00099",
    partMatchedOnly: false,
    matchedByDmc: true
  });
  assert.deepEqual(core.parseBarcodePayload("04E103063R  260418000567A", parts, { allowDmcMatch: false }), {
    matchedPartId: null,
    matchedPartName: "",
    serialNumber: "04E103063R  260418000567A",
    partMatchedOnly: false,
    matchedByDmc: false
  });
  const suffixParts = [
    { id: "s1", name: "Skříň A", header: {}, dmcSample: "260415000123-04E103064K" },
    { id: "s2", name: "Skříň B", header: {}, dmcSample: "260415000999-04E103099M" },
    { id: "s3", name: "Skříň Wildcard", header: {}, dmcSample: "*XYZ789*" }
  ];
  assert.equal(
    core.parseBarcodePayload("261220000888-04E103064K", suffixParts, { allowDmcMatch: true }).matchedPartId,
    "s1",
    "Master DMC se společným pevným koncem (suffix) musí rozpoznat správný díl."
  );
  assert.equal(
    core.parseBarcodePayload("261220000888-04E103099M", suffixParts, { allowDmcMatch: true }).matchedPartId,
    "s2",
    "Master DMC s jiným pevným koncem musí rozpoznat druhý díl."
  );
  assert.equal(
    core.parseBarcodePayload("LOT99-XYZ789-0042", suffixParts, { allowDmcMatch: true }).matchedPartId,
    "s3",
    "Master DMC se zástupným znakem * musí rozpoznat díl podle pevné části."
  );
  // 2c. ReDoS-safe iterative wildcard matching with many '*'
  const redosStart = Date.now();
  const redosParts = [{ id: "r1", name: "ReDoS", header: {}, dmcSample: "a*a*a*a*a*a*a*a*a*a*a*a*a*a*b" }];
  assert.equal(
    core.parseBarcodePayload("a".repeat(45), redosParts, { allowDmcMatch: true }).matchedPartId,
    null
  );
  assert.ok(Date.now() - redosStart < 250, "Porovnání vzoru se zástupnými znaky * nesmí vykazovat exponenciální backtracking.");
  // 2d. Explicit wildcard pattern must NOT fall through to fuzzy prefix match on failure
  const strictWildParts = [{ id: "w1", name: "Strict", header: {}, dmcSample: "04E103063R-A*" }];
  assert.equal(
    core.parseBarcodePayload("04E103063R-B12345", strictWildParts, { allowDmcMatch: true }).matchedPartId,
    null,
    "Neshodující se explicitní wildcard vzor nesmí propadnout do fuzzy shody."
  );
  assert.equal(
    core.parseBarcodePayload("04E103063R-A99999", strictWildParts, { allowDmcMatch: true }).matchedPartId,
    "w1"
  );
  // 2e. Short numeric-only serial must NOT falsely switch parts
  assert.equal(
    core.parseBarcodePayload("123", parts, { allowDmcMatch: true }).matchedPartId,
    null,
    "Krátké číselné sériové číslo nesmí falešně přepnout díl."
  );

  // 3. History CSV export (UTF-8 BOM, quoting, Excel formula injection defense, leading-dot decimals, duplicate keys)
  const csv = core.buildHistoryCsv([
    {
      savedAt: "2026-12-20T10:00:00.000Z",
      partName: "Díl; \"A\"",
      serialNumber: "=CMD('calc')",
      operator: "Novák Jan",
      allOk: true,
      characteristics: [
        { number: "1", name: "Průměr", characteristicType: "Průměr" },
        { number: "2", name: "Odchylka", characteristicType: "Vzdálenost" },
        { number: "2", name: "Odchylka", characteristicType: "Vzdálenost" },
        { number: "3", name: "Vizuální", characteristicType: "Rozměr OK / NOK" }
      ],
      results: [
        { number: "1", name: "Průměr", value: "10.050", rawValue: "10.05", ok: true },
        { number: "2", name: "Odchylka", value: "-0.250", rawValue: "-0.25", ok: true },
        { number: "2", name: "Odchylka", value: "-0.500", rawValue: "-.5", ok: true },
        { number: "3", name: "Vizuální", value: "0", rawValue: "0", ok: true }
      ]
    },
    {
      savedAt: "2026-12-20T10:05:00.000Z",
      partName: "Díl B",
      serialNumber: "SN-02",
      operator: "+SUM(A1:A2)",
      allOk: false,
      characteristics: [
        { number: "1", name: "Průměr", characteristicType: "Průměr" },
        { number: "3", name: "Vizuální", characteristicType: "Rozměr OK / NOK" }
      ],
      results: [
        { number: "1", name: "Průměr", value: "12.500", rawValue: "12.5", ok: false },
        { number: "3", name: "Vizuální", value: "1", rawValue: "1", ok: false }
      ]
    }
  ], { delimiter: ";", decimalSeparator: ",", binaryType: "Rozměr OK / NOK" });
  assert.ok(csv.startsWith("\uFEFF"), "CSV musí začínat UTF-8 BOM pro Excel.");
  assert.ok(csv.includes('"Díl; ""A"""'), "CSV musí správně escapovat středník a uvozovky.");
  assert.ok(csv.includes("'=CMD('calc')"), "CSV musí neutralizovat vzorce začínající =.");
  assert.ok(csv.includes("'+SUM(A1:A2)"), "CSV musí neutralizovat vzorce začínající +.");
  assert.ok(csv.includes("2 Odchylka (#2)"), "Duplicitní kombinace číslo+název charakteristiky musí v CSV dostat vlastní sloupec (#2).");
  assert.ok(csv.includes(";10,05;-0,25;-0,5;OK\r\n"), "CS/DE CSV musí používat desetinnou čárku i pro zápis -.5, bez apostrofu před záporným číslem, a atributy vypsat jako OK.");
  assert.ok(csv.includes(";12,5;;;NOK\r\n"), "Atributivní NOK hodnota se musí v CSV vypsat jako NOK místo 1.");

  // 4. SPC metrics (including one-sided tolerances and degenerate lower === upper)
  const spc = core.computeSpcMetrics([10.0, 10.2, 9.8, 10.1, 9.9], 9.0, 11.0);
  assert.equal(spc.n, 5);
  assert.ok(Math.abs(spc.average - 10.0) < 1e-9);
  const expectedCp = 2.0 / (6 * Math.sqrt(0.025));
  assert.ok(Math.abs(spc.cp - expectedCp) < 1e-9);
  assert.ok(Math.abs(spc.cpk - expectedCp) < 1e-9);
  const oneSided = core.computeSpcMetrics([0.4, 0.5, 0.6], NaN, 1.0);
  assert.equal(oneSided.cp, null);
  assert.ok(oneSided.cpk > 1);
  const degenerate = core.computeSpcMetrics([10.0, 10.1, 9.9], 10.0, 10.0);
  assert.equal(degenerate.cp, null, "Při dolní mezi rovné horní mezi nesmí být spočteno Cp.");
  assert.equal(degenerate.cpk, null, "Při dolní mezi rovné horní mezi nesmí být spočteno jednostranné Cpk.");

  // 5. DFQ decimal formatting
  assert.equal(core.formatDfqDecimalCore("-0.0001"), "0.000");
  assert.equal(core.formatDfqDecimalCore("1,25"), "1.250");
  assert.equal(core.formatDfqDecimalCore("12,"), "12.000");
  assert.equal(core.formatDfqDecimalCore("12."), "12.000");
  assert.equal(core.formatDfqDecimalCore("-.5"), "-0.500");
  assert.equal(core.formatDfqDecimalCore("1e5"), null);
  assert.equal(core.formatDfqDecimalCore("9999999999999999"), null);

  console.log("Kontrola jádra (PlanCheckCore): OK");
}

runCoreChecks().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
