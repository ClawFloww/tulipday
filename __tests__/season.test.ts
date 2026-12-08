import { describe, expect, it } from "vitest";
import { amsterdamDate, endOfDayAmsterdam, isWithinSeason, seasonEnd, type Season } from "@/lib/season";

const SEASON_2027: Season = { year: 2027, starts_at: "2027-03-18", ends_at: "2027-05-09" };

describe("endOfDayAmsterdam", () => {
  it("wintertijd: einde van de dag is 23:00 UTC", () => {
    expect(endOfDayAmsterdam(new Date("2027-03-18T10:00:00Z")).toISOString()).toBe("2027-03-18T23:00:00.000Z");
  });

  it("zomertijd: einde van de dag is 22:00 UTC", () => {
    expect(endOfDayAmsterdam(new Date("2027-04-20T10:00:00Z")).toISOString()).toBe("2027-04-20T22:00:00.000Z");
  });

  it("dag van de overgang naar zomertijd (28 maart 2027)", () => {
    expect(endOfDayAmsterdam(new Date("2027-03-28T12:00:00Z")).toISOString()).toBe("2027-03-28T22:00:00.000Z");
  });

  it("na middernacht in Amsterdam maar nog de vorige dag in UTC telt als de nieuwe dag", () => {
    // 22:30 UTC op 20 april = 00:30 op 21 april in Amsterdam
    expect(amsterdamDate(new Date("2027-04-20T22:30:00Z"))).toBe("2027-04-21");
    expect(endOfDayAmsterdam(new Date("2027-04-20T22:30:00Z")).toISOString()).toBe("2027-04-21T22:00:00.000Z");
  });

  it("vlak voor middernacht in Amsterdam is nog dezelfde dag", () => {
    expect(endOfDayAmsterdam(new Date("2027-04-20T21:59:00Z")).toISOString()).toBe("2027-04-20T22:00:00.000Z");
  });

  it("einde van de maand loopt door naar de volgende maand", () => {
    expect(endOfDayAmsterdam(new Date("2027-04-30T12:00:00Z")).toISOString()).toBe("2027-04-30T22:00:00.000Z");
  });
});

describe("seizoen", () => {
  it("seizoenspas loopt tot het einde van ends_at", () => {
    expect(seasonEnd(SEASON_2027).toISOString()).toBe("2027-05-09T22:00:00.000Z");
  });

  it("grenzen tellen mee, daarbuiten niet", () => {
    expect(isWithinSeason(SEASON_2027, new Date("2027-03-17T23:30:00Z"))).toBe(true);  // 18 maart 00:30
    expect(isWithinSeason(SEASON_2027, new Date("2027-03-17T22:30:00Z"))).toBe(false); // 17 maart 23:30
    expect(isWithinSeason(SEASON_2027, new Date("2027-05-09T21:59:00Z"))).toBe(true);
    expect(isWithinSeason(SEASON_2027, new Date("2027-05-09T22:00:00Z"))).toBe(false);
  });
});
