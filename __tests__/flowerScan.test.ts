/**
 * Tests voor de bloemenscanner (lib/flowerScan.ts, flowerKeysOf).
 *
 * Kritiekheid: MIDDEL
 * - Het AI-antwoord is vrije tekst; alleen een gecontroleerd ScanResult mag de UI bereiken.
 * - Bij een bollenbloem tonen we nooit AI-weetjes, alleen onze eigen teksten.
 */

import { describe, it, expect } from "vitest";
import { parseScanResult } from "@/lib/flowerScan";
import { flowerKeysOf } from "@/lib/routeLabels";

const valid = {
  isFlower: true,
  bulbKey: null,
  commonName: "Roos",
  scientificName: "Rosa",
  confidence: "high",
  facts: ["Rozen zijn familie van de appel.", "Er bestaan duizenden rassen."],
};

describe("parseScanResult", () => {
  it("leest geldige JSON", () => {
    expect(parseScanResult(JSON.stringify(valid))).toEqual(valid);
  });

  it("leest JSON tussen ```json-hekken", () => {
    expect(parseScanResult("```json\n" + JSON.stringify(valid) + "\n```")).toEqual(valid);
  });

  it("leest JSON met tekst ervoor en erna", () => {
    expect(parseScanResult("Hier is het: " + JSON.stringify(valid) + " Groet!")).toEqual(valid);
  });

  it("normaliseert een bulbKey in hoofdletters", () => {
    const r = parseScanResult(JSON.stringify({ ...valid, bulbKey: "Tulip" }));
    expect(r?.bulbKey).toBe("tulip");
  });

  it("behandelt een onbekende bulbKey als overige bloem en houdt de weetjes", () => {
    const r = parseScanResult(JSON.stringify({ ...valid, bulbKey: "rose" }));
    expect(r?.bulbKey).toBeNull();
    expect(r?.facts).toEqual(valid.facts);
  });

  it("gooit AI-weetjes weg bij een bollenbloem", () => {
    const r = parseScanResult(JSON.stringify({ ...valid, bulbKey: "hyacinth", facts: ["x"] }));
    expect(r?.bulbKey).toBe("hyacinth");
    expect(r?.facts).toEqual([]);
  });

  it("weigert een antwoord zonder commonName", () => {
    const { commonName: _omit, ...rest } = valid;
    expect(parseScanResult(JSON.stringify(rest))).toBeNull();
  });

  it("weigert een onbekende betrouwbaarheid", () => {
    expect(parseScanResult(JSON.stringify({ ...valid, confidence: "sure" }))).toBeNull();
  });

  it("weigert tekst zonder JSON", () => {
    expect(parseScanResult("Ik weet het niet")).toBeNull();
  });

  it("houdt maximaal 3 niet-lege weetjes over", () => {
    const r = parseScanResult(JSON.stringify({ ...valid, facts: ["a", "", "b", "c", "d"] }));
    expect(r?.facts).toEqual(["a", "b", "c"]);
  });
});

describe("flowerKeysOf", () => {
  it("splitst komma-gescheiden Nederlandse namen", () => {
    expect(flowerKeysOf("Tulpen, hyacint")).toEqual(["tulip", "hyacinth"]);
  });

  it("kent Engelse meervouden", () => {
    expect(flowerKeysOf("Daffodils")).toEqual(["daffodil"]);
  });

  it("kent blauwe druifjes", () => {
    expect(flowerKeysOf("blauwe druifjes")).toEqual(["muscari"]);
  });

  it("geeft een lege lijst bij null", () => {
    expect(flowerKeysOf(null)).toEqual([]);
  });
});
