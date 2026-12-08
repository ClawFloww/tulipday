// Planner types — TulipDay route planner

import type { OpeningHours } from "@/lib/openingHours";
import type { LocationTag } from "@/lib/types";
import type { BloomForecast } from "@/lib/bloomForecast";

export type GroupType   = "solo" | "couple" | "family" | "friends";
export type TimeBudget  = "2h" | "half" | "full";
export type Transport   = "walking" | "cycling" | "car";
export type Vibe        = "bloemen" | "fotografie" | "cultuur" | "eten" | "natuur";
export type Pace        = "relaxed" | "normal" | "active";
/** "Houd rekening met" in stap 1; label planner.need.<need> */
export type Need        = "kids" | "accessible" | "dog" | "free";

export interface PlannerProfile {
  group:      GroupType;
  time:       TimeBudget;
  transport:  Transport;
  vibes:      Vibe[];
  pace:       Pace;
  /** Ontbreekt in profielen van vóór 2026-12-08: geldt dan als []. */
  needs?:     Need[];
}

// A raw Supabase location row (fields we fetch for scoring)
export interface LocationCandidate {
  id:           string;
  title:        string;
  slug:         string | null;
  latitude:     number;
  longitude:    number;
  category:     string | null;
  bloom_status: string | null;
  access_type:  string | null;
  photo_score:  number | null;   // 1-5
  crowd_score:  number | null;   // 1 (heel rustig) - 5 (zeer druk)
  image_url:    string | null;
  opening_hours: OpeningHours | null;
  tags?:        LocationTag[] | null;
  forecast?:    BloomForecast | null;  // bloeivoorspelling (alleen bloemenvelden, in het seizoen)
}

export interface ScoredLocation extends LocationCandidate {
  score:       number;
  reasons:     string[];    // "waarom voor jou": vertaalsleutels onder plan_results.*
  vibeTags:    string[];
  accessible:  boolean;
  avgVisitMin: number;
}

export interface PlannedStop {
  id:          string;
  name:        string;
  slug:        string | null;
  lat:         number;
  lng:         number;
  category:    string;
  image_url:   string | null;
  bloom_status: string | null;
  access_type: string | null;
  crowd_score: number | null;
  photo_score: number | null;
  startMin:    number;   // minuten na 09:00
  durationMin: number;
  reasons:     string[];
}

// Uitleg bij de uitkomst; vertaalsleutel plan_results.notice_<key>
export type PlanNoticeKey = "off_season" | "few_bloom" | "vibe_no_time" | "vibe_unavailable" | "needs_few";

export interface PlanNotice {
  key:    PlanNoticeKey;
  vibes?: Vibe[];   // bij vibe_no_time / vibe_unavailable
}

export interface DayPlan {
  profile:   PlannerProfile;
  stops:     PlannedStop[];
  totalMin:  number;
  distanceKm: number; // over de weg, van eerste tot laatste stop
  notices:   PlanNotice[];
  generatedAt: string; // ISO timestamp
}

// Variant van de dagroute; label plan_results.variant_<id>
export type RouteVariantId = "recommended" | "compact" | "quiet";

export interface RouteVariant {
  id:   RouteVariantId;
  plan: DayPlan;
}

// localStorage keys
export const PLANNER_PROFILE_KEY = "tulipday_planner_profile";
export const PLANNER_RESULT_KEY  = "tulipday_planner_result";
