export type BloomStatus = "early" | "blooming" | "peak" | "ending";
export type Category = "flower_field" | "photo_spot" | "attraction" | "food" | "parking" | "bike_rental" | "heritage";
export type RouteType = "car" | "bike" | "walk" | "family" | "photo";
export type AccessType = "roadside_only" | "public_access" | "private_view_only";
// Labels naast de categorie (migratie 20261206000002, CHECK houdt de lijst gelijk)
export type LocationTag =
  | "nature" | "culture" | "history" | "photogenic" | "beach"
  | "kids" | "dogs" | "free" | "indoor" | "spring_only" | "iconic"
  // Voor de planner (migratie 20261208000000): speeltuin, honden niet toegestaan, drempelvrij
  | "playground" | "no_dogs" | "step_free"
  // Alleen tijdens de Bloemencorso-periode zichtbaar (migratie 20261213000002)
  | "corso_only"
  // Pluktuin: zelf bloemen plukken mag (migratie 20261215000000)
  | "pick_garden"
  // Maar één dag per jaar iets te doen; niet in de dagplanner (migratie 20261215000004)
  | "single_day";

export type { OpeningHours } from "./openingHours";

export interface Location {
  id: string;
  title: string;
  slug: string;
  category: Category;
  tags?: LocationTag[];
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  short_description: string | null;
  full_description: string | null;
  flower_type: string | null;
  bloom_status: BloomStatus | null;
  photo_score: number | null;
  crowd_score: number | null;
  access_type: AccessType | null;
  parking_info: string | null;
  best_visit_time: string | null;
  image_url: string | null;
  // Naamsvermelding fotograaf (Unsplash-foto's)
  image_credit_name?: string | null;
  image_credit_url?: string | null;
  opening_hours: import("./openingHours").OpeningHours | null;
  website_url: string | null;
  // Officiële kaartverkoop (migratie 20261213000000); leeg = geen online tickets
  ticket_url?: string | null;
  // Google place ID voor reviews (migratie 20261213000003); leeg = geen reviews
  google_place_id?: string | null;
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type RouteSource = "osm" | "overpass" | "tulipday" | "mixed";

export interface PhotoSpot {
  lat:    number;
  lng:    number;
  tip_nl: string;
}

export interface Route {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  route_type: RouteType | null;
  duration_minutes: number | null;
  distance_km: number | null;
  cover_image_url: string | null;
  // Naamsvermelding fotograaf (Unsplash-foto's)
  image_credit_name?: string | null;
  image_credit_url?: string | null;
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
  // Licentie & bronvermelding (ODbL-verplichting)
  source?: RouteSource;
  license?: string;
  attribution?: string;
  source_url?: string;
  osm_relation?: string;
  // Extra metadata
  theme?: string;
  bloom_peak?: string[];
  photo_spots?: PhotoSpot[];
  // GPX-route geometrie: array van [lat, lng] punten
  geometry_points?: [number, number][] | null;
  // Route categorisatie (20260509)
  activity?: string | null;
  distance_category?: string[] | null;
  difficulty?: string | null;
  target_audience?: string[] | null;
  environment?: string[] | null;
  themes?: string[] | null;
}

export interface RouteStop {
  id: string;
  sort_order: number;
  locations: Location;
}

export interface OnboardingPrefs {
  intent: string;
  transport: string;
  time: string;
}

export type PhotoStatus = "pending" | "approved" | "rejected";

export interface LocationPhoto {
  id: string;
  location_id: string;
  session_id: string;
  storage_path: string;
  public_url: string | null;
  caption: string | null;
  status: PhotoStatus;
  bloom_confirmed: boolean;
  rejection_reason: string | null;
  uploaded_at: string;
  approved_at: string | null;
  approved_by: string | null;
  is_reported: boolean;
  report_reason: string | null;
}
