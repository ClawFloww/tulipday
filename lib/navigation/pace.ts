// Gemeten tempo voor de aankomsttijd. De geplande duur (of een vaste snelheid
// per vervoer) is een gok; na een paar minuten onderweg weet je beter hoe hard
// iemand echt gaat. Korte stilstand (stoplicht, oversteken) telt mee, een
// langere pauze (foto's bij een veld, koffie) niet.

const TAU_S        = 120;  // gemiddelde over ongeveer de laatste twee minuten
const PAUSE_S      = 60;   // langer stil dan dit = pauze, telt niet mee
const FULL_TRUST_S = 600;  // na zoveel gemeten seconden weegt het tempo maximaal
const MAX_WEIGHT   = 0.7;  // de planning blijft altijd een beetje meetellen
const MAX_GAP_S    = 10;   // langer geen fix: dat stuk niet meetellen

export type Pace = {
  /** Gemiddelde snelheid in m/s; null vóór de eerste meting. */
  speed:      number | null;
  /** Seconden die in het gemiddelde zitten. */
  measuredS:  number;
  /** Tijd (ms) van de vorige fix. */
  lastT:      number | null;
  /** Sinds wanneer (ms) je stilstaat; null = je beweegt. */
  stillSince: number | null;
};

export const initialPace: Pace = { speed: null, measuredS: 0, lastT: null, stillSince: null };

/** Verwerkt een fix. `speed` in m/s (null = onbekend), `moving` vanaf deze snelheid. */
export function updatePace(pace: Pace, speed: number | null, t: number, moving: number): Pace {
  const v = speed ?? 0;
  const still = v < moving;
  const stillSince = still ? pace.stillSince ?? t : null;
  const dt = pace.lastT === null ? 0 : (t - pace.lastT) / 1000;
  const next = { ...pace, lastT: t, stillSince };
  if (dt <= 0 || dt > MAX_GAP_S || speed === null) return next;
  if (still && stillSince !== null && (t - stillSince) / 1000 > PAUSE_S) return next;

  const k = 1 - Math.exp(-dt / TAU_S);
  return {
    ...next,
    speed:     pace.speed === null ? v : pace.speed + (v - pace.speed) * k,
    measuredS: pace.measuredS + dt,
  };
}

/** Snelheid voor de aankomsttijd: planning, steeds meer bijgestuurd door het gemeten tempo. */
export function blendedSpeed(planned: number, pace: Pace): number {
  if (pace.speed === null || pace.speed <= 0) return planned;
  const w = Math.min(MAX_WEIGHT, (pace.measuredS / FULL_TRUST_S) * MAX_WEIGHT);
  return planned * (1 - w) + pace.speed * w;
}
