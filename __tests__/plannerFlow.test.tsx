/**
 * Tests voor components/planner/PlannerFlow.tsx — vooraf invullen
 *
 * Kritiekheid: MIDDEL
 * - Na "Aanpassen" moeten de keuzes van de vorige route klaarstaan.
 * - Ongeldige of kapotte opslag mag de vragenflow niet breken.
 * - Een tik op een tempo rondt de flow direct af.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import PlannerFlow from "@/components/planner/PlannerFlow";
import { PLANNER_PROFILE_KEY, PLANNER_RESULT_KEY } from "@/lib/planner/types";
import type { PlannerProfile } from "@/lib/planner/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({ locale: "nl" }),
}));

// Sleutels als tekst, zodat de tests taalonafhankelijk zijn
vi.mock("@/lib/i18n-context", () => ({
  useT: () => ({ t: (key: string) => key }),
}));

// Geen animaties: elke stap staat direct in de DOM
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: {
    div: ({ children, className }: { children: React.ReactNode; className?: string }) => (
      <div className={className}>{children}</div>
    ),
  },
}));

const PROFILE: PlannerProfile = {
  group: "couple", time: "half", transport: "cycling", vibes: ["bloemen", "eten"], pace: "relaxed",
};

const option = (labelKey: string) => screen.getByText(labelKey).closest("button")!;
const pressed = (el: HTMLElement) => el.getAttribute("aria-pressed") === "true";
const next   = () => fireEvent.click(screen.getByText("common.next"));

beforeEach(() => {
  cleanup();
  localStorage.clear();
  push.mockClear();
});

describe("PlannerFlow — vooraf invullen", () => {
  it("zet de keuzes van het opgeslagen profiel klaar in elke stap", () => {
    localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify(PROFILE));
    render(<PlannerFlow />);

    expect(pressed(option("planner.group.couple"))).toBe(true);
    expect(pressed(option("planner.group.solo"))).toBe(false);
    next();
    expect(pressed(option("planner.time.half"))).toBe(true);
    next();
    expect(pressed(option("planner.transport.cycling"))).toBe(true);
    next();
    expect(pressed(option("planner.vibe.flowers"))).toBe(true);
    expect(pressed(option("planner.vibe.food"))).toBe(true);
    expect(pressed(option("planner.vibe.culture"))).toBe(false);
    next();
    expect(pressed(option("planner.pace.relaxed"))).toBe(true);
  });

  it("begint leeg zonder opgeslagen profiel", () => {
    render(<PlannerFlow />);
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(screen.getByText("common.next").closest("button")!.disabled).toBe(true);
  });

  it("negeert ongeldige waarden en houdt de geldige", () => {
    localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify({
      group: "aliens", time: "half", transport: "cycling", vibes: ["bloemen", "zwemmen"], pace: "turbo",
    }));
    render(<PlannerFlow />);

    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    // Groep kiezen gaat niet vanzelf door (de wensen staan eronder)
    fireEvent.click(option("planner.group.solo"));
    expect(pressed(option("planner.group.solo"))).toBe(true);
    next();
    expect(pressed(option("planner.time.half"))).toBe(true);
    next();
    next();
    expect(screen.queryAllByRole("button", { pressed: true }).map((b) => b.textContent))
      .toEqual([expect.stringContaining("planner.vibe.flowers")]);
    next();
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("breekt niet op kapotte opslag", () => {
    localStorage.setItem(PLANNER_PROFILE_KEY, "{kapot");
    render(<PlannerFlow />);
    expect(screen.queryByText("planner.step_group")).not.toBeNull();
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("rondt af met één tik op een tempo, met de vooraf ingevulde keuzes", () => {
    localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify(PROFILE));
    const onComplete = vi.fn();
    render(<PlannerFlow onComplete={onComplete} />);

    next(); next(); next(); next();
    fireEvent.click(option("planner.pace.active"));

    expect(onComplete).toHaveBeenCalledWith({ ...PROFILE, pace: "active", needs: [] });
    expect(JSON.parse(localStorage.getItem(PLANNER_PROFILE_KEY)!)).toEqual({ ...PROFILE, pace: "active", needs: [] });
  });
});

describe("PlannerFlow — houd rekening met", () => {
  const chip = (key: string) => screen.getByText(key).closest("button")!;
  function finishWith(onComplete: ReturnType<typeof vi.fn>) {
    next();
    fireEvent.click(option("planner.time.half"));
    fireEvent.click(option("planner.transport.cycling"));
    next();
    fireEvent.click(option("planner.pace.normal"));
    return onComplete.mock.calls[0][0] as PlannerProfile;
  }

  it("zet Kinderen aan bij Familie en weer uit bij een andere groep", () => {
    render(<PlannerFlow />);
    fireEvent.click(option("planner.group.family"));
    expect(pressed(chip("planner.need.kids"))).toBe(true);
    fireEvent.click(option("planner.group.couple"));
    expect(pressed(chip("planner.need.kids"))).toBe(false);
  });

  it("laat de wensen met rust zodra de gebruiker ze zelf kiest", () => {
    render(<PlannerFlow />);
    fireEvent.click(chip("planner.need.dog"));
    fireEvent.click(option("planner.group.family"));
    expect(pressed(chip("planner.need.kids"))).toBe(false);
    expect(pressed(chip("planner.need.dog"))).toBe(true);
  });

  it("neemt de wensen mee in het profiel", () => {
    const onComplete = vi.fn();
    render(<PlannerFlow onComplete={onComplete} />);
    fireEvent.click(option("planner.group.family"));
    fireEvent.click(chip("planner.need.free"));
    expect(finishWith(onComplete).needs).toEqual(["kids", "free"]);
  });

  it("vult opgeslagen wensen in en negeert onbekende", () => {
    localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify({ ...PROFILE, needs: ["dog", "vliegen"] }));
    render(<PlannerFlow />);
    expect(pressed(chip("planner.need.dog"))).toBe(true);
    expect(pressed(chip("planner.need.kids"))).toBe(false);
  });
});

describe("PlannerFlow — bewaarde dagroute", () => {
  it("toont de link naar de bewaarde route als die er is", () => {
    localStorage.setItem(PLANNER_RESULT_KEY, JSON.stringify({ stops: [{ id: "a" }] }));
    render(<PlannerFlow />);
    fireEvent.click(screen.getByText("planner.open_saved"));
    expect(push).toHaveBeenCalledWith("/nl/plan/results?saved=1");
  });

  it("verbergt de link zonder bewaarde route en in de onboarding", () => {
    render(<PlannerFlow />);
    expect(screen.queryByText("planner.open_saved")).toBeNull();
    cleanup();

    localStorage.setItem(PLANNER_RESULT_KEY, JSON.stringify({ stops: [{ id: "a" }] }));
    render(<PlannerFlow onComplete={vi.fn()} />);
    expect(screen.queryByText("planner.open_saved")).toBeNull();
  });
});
