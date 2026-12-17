/**
 * Tests voor het draaien van de navigatiekaart (kompas of rijrichting) en de
 * beweging van de stip tussen twee GPS-fixes.
 */

import { describe, it, expect } from "vitest";
import { angleDiff, distanceM, type LngLat } from "@/lib/navigation/geometry";
import { compassTau, followsCompass, headingFromOrientation } from "@/lib/navigation/heading";
import { advanceAlong, advanceFree, movePoint } from "@/lib/navigation/motion";

const near = (actual: number | null, expected: number) =>
  expect(Math.abs(angleDiff(actual!, expected))).toBeLessThan(0.01);

describe("headingFromOrientation", () => {
  it("geeft de koers van de bovenkant, hoe schuin je de telefoon ook houdt", () => {
    for (const beta of [0, 30, 60, 89, 90, 110]) {
      near(headingFromOrientation(0, beta, 0, 0), 0);
      near(headingFromOrientation(90, beta, 0, 0), 270); // linksom gedraaid: west
      near(headingFromOrientation(270, beta, 0, 0), 90);
    }
  });

  it("plat op tafel kantelen verandert de koers niet", () => {
    near(headingFromOrientation(0, 0, 20, 0), 0);
  });

  it("houdt rekening met een liggend scherm", () => {
    // Toestel een kwartslag linksom (bovenkant naar het westen), scherm draait mee: boven is noord
    near(headingFromOrientation(90, 0, 0, 90), 0);
    near(headingFromOrientation(270, 0, 0, 270), 0);
  });
});

describe("followsCompass", () => {
  it("lopend altijd, in de auto nooit", () => {
    expect(followsCompass("walk", 1.5, false)).toBe(true);
    expect(followsCompass("car", 0, true)).toBe(false);
  });

  it("op de fiets alleen bij (bijna) stilstand, zonder heen en weer te schakelen", () => {
    expect(followsCompass("bike", 0, false)).toBe(true);
    expect(followsCompass("bike", 4, true)).toBe(false);
    expect(followsCompass("bike", 1.7, true)).toBe(true);
    expect(followsCompass("bike", 1.7, false)).toBe(false);
  });
});

describe("compassTau", () => {
  it("volgt een echte draai sneller dan een trilling", () => {
    expect(compassTau(1)).toBe(280);
    expect(compassTau(-90)).toBe(80);
  });
});

describe("advanceAlong", () => {
  const run = (along: number, start: number, speed: number, frames: number, dt = 1000 / 60) => {
    const path = [along];
    for (let i = 1; i <= frames; i++) path.push(advanceAlong(path[i - 1], start + (speed * i * dt) / 1000, speed, dt));
    return path;
  };

  it("loopt bij constante snelheid niet achter", () => {
    const path = run(0, 0, 14, 120);
    expect(path[120]).toBeCloseTo(28, 5);
  });

  it("te ver vooruit: rijdt langzamer door, staat niet stil en gaat niet terug", () => {
    const path = run(10, 0, 4, 60);
    for (let i = 1; i < path.length; i++) expect(path[i]).toBeGreaterThan(path[i - 1]);
    expect(path[60] - 4).toBeLessThan(10); // de voorsprong slinkt
  });

  it("staat stil bij snelheid 0 en een kleine fout naar achteren", () => {
    expect(advanceAlong(10, 5, 0, 16)).toBe(10);
  });

  it("schuift wel terug bij een grote fout", () => {
    expect(advanceAlong(100, 60, 0, 16)).toBeLessThan(100);
  });

  it("voelt op 30 en 120 Hz hetzelfde", () => {
    expect(run(0, 8, 4, 30, 1000 / 30)[30]).toBeCloseTo(run(0, 8, 4, 120, 1000 / 120)[120], 1);
  });
});

describe("advanceFree", () => {
  const start: LngLat = [4.55, 52.26];

  it("movePoint verplaatst de juiste afstand", () => {
    expect(distanceM(start, movePoint(start, 90, 50))).toBeCloseTo(50, 1);
    expect(movePoint(start, 90, 50)[0]).toBeGreaterThan(start[0]);
  });

  it("beweegt naast de route gelijkmatig door, zonder achterstand", () => {
    let p = start;
    for (let i = 1; i <= 60; i++) p = advanceFree(p, movePoint(start, 45, (4 * i) / 60), 45, 4, 1000 / 60);
    expect(distanceM(p, movePoint(start, 45, 4))).toBeLessThan(0.05);
  });
});
