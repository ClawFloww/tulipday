// TypeScript-types voor de Partner Portal-dataset. Deze types worden
// gedeeld door de client- en server-helpers in lib/partner/* en door de
// componenten in components/partner/*.

import type { BloomStatus } from "@/lib/types";
import type { PackageTier } from "@/lib/partnerPackages";

export type PartnerCategory =
  | "horeca"
  | "fietsverhuur"
  | "attractie"
  | "recreatiepark"
  | "accommodatie"
  | "bollenveld"
  | "evenement";

export type OperationalStatus = "open" | "closing_soon" | "closed";
export type CrowdLevel        = "quiet" | "normal" | "busy" | "full";
export type BloomPhase        = "not_yet" | "first_buds" | "starting" | "peak" | "fading";
export type BloomSource       = "partner" | "user" | "admin" | "system";

export interface Partner {
  id:            string;
  name:          string;
  contact_email: string;
  contact_phone: string | null;
  kvk_number:    string | null;
  offer_text:    string | null;
  active:        boolean;
  created_at:    string;
  updated_at:    string;
}

export interface PartnerLocation {
  id:          string;
  partner_id:  string;
  location_id: string;
  category:    PartnerCategory;
  created_at:  string;
  /** Wordt los meegeleverd door queries.getPartnerLocations() */
  location?: {
    id:        string;
    title:     string;
    address:   string | null;
    category:  string | null;
    image_url: string | null;
  };
}

export interface PartnerSession {
  userId:           string;
  email:            string;
  partner:          Partner;
  partnerLocations: PartnerLocation[];
}

export interface OperationalUpdateRow {
  id:                  string;
  partner_location_id: string;
  status:              OperationalStatus;
  crowd_level:         CrowdLevel | null;
  notes:               string | null;
  created_by:          string | null;
  created_at:          string;
}

export interface BloomUpdateRow {
  id:                  string;
  partner_location_id: string | null;
  location_id:         string;
  phase:               BloomPhase;
  notes:               string | null;
  source:              BloomSource;
  created_by:          string | null;
  created_at:          string;
}

export interface CurrentOperationalStatus {
  partner_location_id: string;
  status:              OperationalStatus;
  crowd_level:         CrowdLevel | null;
  notes:               string | null;
  updated_at:          string;
}

/** Bloeistatus zoals de app hem toont (locations.bloom_status) + laatste melding. */
export interface CurrentBloomStatus {
  status:     BloomStatus | null;
  notes:      string | null;
  updated_at: string | null;
}

/** Dagtotalen uit de Supabase-functie partner_stats (anonieme tellingen). */
export interface PartnerStatsDay {
  day:            string; // YYYY-MM-DD, Nederlandse tijd
  card_views:     number;
  cta_clicks:     number;
  routes_started: number;
  shown_on_route: number;
}

// ─── Admin-view types ─────────────────────────────────────────────────────────
// Vormen die app/admin/partner-actions.ts teruggeeft aan het admin-paneel.
// Ze staan hier en niet in het actions-bestand zelf, omdat een "use server"-
// module uitsluitend async functies mag exporteren.

export interface AdminPartnerLocation {
  id:          string;
  location_id: string;
  category:    PartnerCategory;
  title:       string;
  address:     string | null;
}

export interface AdminPartnerUser {
  id:         string;
  user_id:    string;
  role:       string;
  email:      string;
  created_at: string;
  /** null zolang de partner de uitnodiging nog niet heeft geaccepteerd */
  last_sign_in_at: string | null;
}

export interface AdminPartner {
  id:            string;
  name:          string;
  contact_email: string;
  contact_phone: string | null;
  kvk_number:    string | null;
  active:        boolean;
  created_at:    string;
  locations:     AdminPartnerLocation[];
  users:         AdminPartnerUser[];
}

export interface AdminPartnerUpdate {
  id:         string;
  kind:       "bloom" | "operational";
  status:     string;
  crowd:      string | null;
  notes:      string | null;
  created_at: string;
  title:      string;
}

// ─── Partnerpakketten (admin) ─────────────────────────────────────────────────

export interface AdminPackage {
  id:               string;
  partner_id:       string;
  tier:             PackageTier;
  list_price_cents: number;
  discount_percent: number;
  amount_cents:     number;
  is_founding:      boolean;
  paid_at:          string | null;
  starts_at:        string;
  ends_at:          string;
  invoice_ref:      string | null;
}

export interface AdminPackageData {
  seasons:  { id: string; year: number; starts_at: string; ends_at: string; is_active: boolean }[];
  seasonId: string | null;
  partners: { id: string; name: string; active: boolean }[];
  packages: AdminPackage[];
}

export interface AdminPackageInput {
  partnerId:       string;
  seasonId:        string;
  tier:            PackageTier;
  isFounding:      boolean;
  discountPercent: number;
  startsAt:        string;
  endsAt:          string;
  invoiceRef:      string | null;
}

/** Eigen pakket zoals de partner het in het portaal ziet (RLS). */
export interface PartnerPackage {
  tier:      PackageTier;
  paid_at:   string | null;
  starts_at: string;
  ends_at:   string;
}
