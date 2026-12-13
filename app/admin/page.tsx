"use client";

import { useState, useEffect, useTransition, useCallback, useMemo } from "react";
import {
  LogOut, Plus, Pencil, Trash2, Save, X, ChevronUp, ChevronDown,
  Loader2, MapPin, RefreshCw, Check, AlertCircle, Flower2, Utensils, Landmark, Castle, Camera,
  SquareParking, Bike, Map, Star, Images, Handshake, BadgeEuro, BarChart3, Info, Home, Inbox, ImageOff, LayoutList,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import {
  adminCheckSession, adminLogout,
  adminGetLocations, adminCreateLocation, adminUpdateLocation, adminDeleteLocation,
  adminGetRoutes, adminCreateRoute, adminUpdateRoute, adminDeleteRoute,
  adminGetRouteStops, adminAddRouteStop, adminRemoveRouteStop, adminReorderStops,
  adminSetFeatured, adminUpdateBloomStatus, adminBulkUpdateBloomStatus,
  adminGetAllHomepagePicks, adminSetHomepagePicks, adminGetStats,
} from "./actions";
import type { AdminStats } from "./actions";
import { adminGetPhotos, adminGetPendingCount, adminGetReportedCount, adminDismissReport, adminApprovePhoto, adminRejectPhoto, adminEnsurePhotoBucket, type AdminPhotoTab } from "./photo-actions";
import { PartnersSection } from "@/components/admin/PartnersSection";
import { PartnerPackagesSection } from "@/components/admin/PartnerPackagesSection";
import { ImagesSection } from "@/components/admin/ImagesSection";
import { LocationPhoto } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { getOpeningStatus } from "@/lib/openingHours";
import { isBloomSeason } from "@/lib/bloomStatus";

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = "locations" | "routes" | "home" | "photos" | "images" | "bloom" | "partners" | "packages" | "analytics";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = Record<string, any>;

const CATEGORIES  = ["flower_field","photo_spot","attraction","heritage","food","parking","bike_rental"];
const BLOOM_OPTS  = ["early","blooming","peak","ending"];
const ACCESS_OPTS = ["roadside_only","public_access","private_view_only"];
const ROUTE_TYPES = ["car","bike","walk","family","photo"];

// Waarden voor de routefilters. Moeten gelijk blijven aan de lijsten in
// app/[locale]/routes/page.tsx, anders vindt het filter de route niet.
const ROUTE_ACTIVITIES   = ["Fietsroute", "Wandelroute", "Mountainbikeroute", "E-Step Route"];
const ROUTE_DIFFICULTIES = ["Makkelijk", "Gemiddeld", "Moeilijk", "Zeer uitdagend"];
const ROUTE_DISTANCES    = ["Kort", "Middellang", "Lang", "Meerdaagse route"];
const ROUTE_AUDIENCES    = ["Gezinnen", "Beginners", "Senioren", "Rolstoel/Buggy", "Sportieve fietsers", "Sportieve wandelaars"];
const ROUTE_ENVIRONMENTS = ["Bos", "Duinen", "Strand", "Stad", "Polder", "Bloemenvelden"];
const ROUTE_THEMES       = ["Natuur", "Cultuur", "Historisch", "Culinair", "Fotogeniek", "Bloemen"];

function slugify(s: string) {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

// ─── Shared UI helpers ────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "w-full px-3 py-2 text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-tulip-300 focus:border-tulip-400 transition";

function Input({ value, onChange, type = "text", placeholder }: {
  value: string | number; onChange: (v: string) => void;
  type?: string; placeholder?: string;
}) {
  return (
    <input
      type={type} value={value ?? ""} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={inputCls}
    />
  );
}

function Textarea({ value, onChange, rows = 3 }: { value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <textarea
      value={value ?? ""} rows={rows}
      onChange={(e) => onChange(e.target.value)}
      className={`${inputCls} resize-y`}
    />
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={inputCls}>
      <option value="">— kies —</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <div
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors ${checked ? "bg-tulip-500" : "bg-gray-200"}`}
      >
        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${checked ? "translate-x-5" : "translate-x-1"}`} />
      </div>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  );
}

function MultiChips({ value, onChange, options }: {
  value: string[] | null; onChange: (v: string[]) => void; options: string[];
}) {
  const current = value ?? [];
  // Onbekende waarden uit de database ook tonen, zodat ze niet stilletjes verdwijnen
  const all = [...options, ...current.filter((v) => !options.includes(v))];
  return (
    <div className="flex flex-wrap gap-1.5">
      {all.map((o) => {
        const on = current.includes(o);
        return (
          <button
            key={o} type="button"
            onClick={() => onChange(on ? current.filter((v) => v !== o) : [...current, o])}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors
              ${on ? "bg-tulip-500 text-white border-tulip-500" : "bg-white text-gray-600 border-gray-200 hover:border-tulip-300"}`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Toast({ msg, type }: { msg: string; type: "ok" | "err" }) {
  return (
    <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold shadow-xl
      ${type === "ok" ? "bg-green-600 text-white" : "bg-red-600 text-white"}`}>
      {type === "ok" ? <Check size={15} /> : <AlertCircle size={15} />}
      {msg}
    </div>
  );
}

// ─── Location form ────────────────────────────────────────────────────────────

const EMPTY_LOC: Rec = {
  title: "", slug: "", category: "", latitude: "", longitude: "", address: "",
  short_description: "", full_description: "", flower_type: "", bloom_status: "",
  photo_score: "", crowd_score: "", access_type: "", parking_info: "",
  best_visit_time: "", image_url: "", image_credit_name: "", image_credit_url: "",
  opening_hours: "", is_featured: false, is_active: true,
};

function LocationForm({
  initial, onSave, onCancel, busy,
}: { initial: Rec; onSave: (d: Rec) => void; onCancel: () => void; busy: boolean }) {
  const [d, setD] = useState<Rec>({ ...EMPTY_LOC, ...initial });
  const set = (k: string) => (v: string | boolean) => setD((p: Rec) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!d.slug && d.title) setD((p: Rec) => ({ ...p, slug: slugify(d.title) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.title]);

  return (
    <div className="bg-white border border-tulip-100 rounded-2xl p-5 shadow-sm space-y-4">
      <h3 className="font-extrabold text-gray-900">{d.id ? "Locatie bewerken" : "Nieuwe locatie"}</h3>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Titel *"><Input value={d.title} onChange={set("title")} /></Field>
        <Field label="Slug"><Input value={d.slug} onChange={set("slug")} /></Field>
        <Field label="Categorie"><Select value={d.category} onChange={set("category")} options={CATEGORIES} /></Field>
        <Field label="Bloeistatus"><Select value={d.bloom_status} onChange={set("bloom_status")} options={BLOOM_OPTS} /></Field>
        <Field label="Breedtegraad"><Input value={d.latitude} onChange={set("latitude")} type="number" placeholder="52.2558" /></Field>
        <Field label="Lengtegraad"><Input value={d.longitude} onChange={set("longitude")} type="number" placeholder="4.5567" /></Field>
        <Field label="Fotoscore (1-5)"><Input value={d.photo_score} onChange={set("photo_score")} type="number" /></Field>
        <Field label="Drukte (1-5)"><Input value={d.crowd_score} onChange={set("crowd_score")} type="number" /></Field>
        <Field label="Toegang"><Select value={d.access_type} onChange={set("access_type")} options={ACCESS_OPTS} /></Field>
        <Field label="Bloemsoort"><Input value={d.flower_type} onChange={set("flower_type")} placeholder="tulip, narcis" /></Field>
        <Field label="Beste bezoektijd"><Input value={d.best_visit_time} onChange={set("best_visit_time")} /></Field>
        <Field label="Parkeren"><Input value={d.parking_info} onChange={set("parking_info")} /></Field>
      </div>

      <Field label="Adres"><Input value={d.address} onChange={set("address")} /></Field>
      <Field label="Afbeeldings-URL"><Input value={d.image_url} onChange={set("image_url")} placeholder="https://…" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Foto: naam fotograaf"><Input value={d.image_credit_name} onChange={set("image_credit_name")} placeholder="bijv. Lily" /></Field>
        <Field label="Foto: link fotograaf"><Input value={d.image_credit_url} onChange={set("image_credit_url")} placeholder="https://unsplash.com/@…" /></Field>
      </div>
      <Field label="Korte beschrijving"><Textarea value={d.short_description} onChange={set("short_description")} rows={2} /></Field>
      <Field label="Volledige beschrijving"><Textarea value={d.full_description} onChange={set("full_description")} rows={4} /></Field>

      {(d.category === "food" || d.category === "attraction" || d.opening_hours) && (
        <Field label='Openingstijden (JSON) — bijv. {"mon":["09:00","21:00"],"sun":null}'>
          <Textarea
            value={typeof d.opening_hours === "object" && d.opening_hours !== null
              ? JSON.stringify(d.opening_hours, null, 2)
              : (d.opening_hours ?? "")}
            onChange={set("opening_hours")}
            rows={5}
          />
        </Field>
      )}

      <div className="flex gap-6">
        <Toggle checked={!!d.is_featured} onChange={set("is_featured")} label="Uitgelicht" />
        <Toggle checked={!!d.is_active}   onChange={set("is_active")}   label="Actief"   />
      </div>

      <div className="flex gap-2 pt-1">
        <button onClick={() => onSave(d)} disabled={busy || !d.title}
          className="flex items-center gap-2 px-4 py-2 bg-tulip-500 text-white text-sm font-bold rounded-xl
                     hover:bg-tulip-600 disabled:opacity-40 transition-all">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Opslaan
        </button>
        <button onClick={onCancel} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200">
          Annuleren
        </button>
      </div>
    </div>
  );
}

// ─── Locations section ────────────────────────────────────────────────────────

function LocationsSection({ toast }: { toast: (msg: string, type?: "ok" | "err") => void }) {
  const [locations, setLocations] = useState<Rec[]>([]);
  const [editing, setEditing]     = useState<Rec | null>(null);
  const [adding, setAdding]       = useState(false);
  const [search, setSearch]       = useState("");
  const [saving, setSaving]       = useState(false);
  const [isPending, startT]       = useTransition();

  const load = useCallback(() => {
    startT(async () => { setLocations(await adminGetLocations()); });
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSave(data: Rec) {
    setSaving(true);
    // Parse opening_hours JSON string → object
    let opening_hours: unknown = null;
    if (data.opening_hours && typeof data.opening_hours === "string" && data.opening_hours.trim()) {
      try { opening_hours = JSON.parse(data.opening_hours); } catch { toast("Ongeldige JSON bij opening hours", "err"); setSaving(false); return; }
    } else if (typeof data.opening_hours === "object") {
      opening_hours = data.opening_hours;
    }

    const clean: Rec = {
      ...data,
      latitude:    data.latitude    !== "" ? parseFloat(data.latitude)    : null,
      longitude:   data.longitude   !== "" ? parseFloat(data.longitude)   : null,
      photo_score: data.photo_score !== "" ? parseInt(data.photo_score)   : null,
      crowd_score: data.crowd_score !== "" ? parseInt(data.crowd_score)   : null,
      bloom_status:  data.bloom_status  || null,
      category:      data.category      || null,
      image_credit_name: data.image_credit_name?.trim() || null,
      image_credit_url:  data.image_credit_url?.trim()  || null,
      access_type:   data.access_type   || null,
      opening_hours: opening_hours,
    };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, created_at, updated_at, ...fields } = clean;
    // Gewijzigde bloeistatus apart opslaan, zodat hij in bloom_updates komt
    const prevBloom = locations.find((l) => l.id === id)?.bloom_status ?? null;
    const bloomChanged = id && fields.bloom_status !== prevBloom;
    if (bloomChanged) delete fields.bloom_status;
    const res = id
      ? await adminUpdateLocation(id, fields)
      : await adminCreateLocation(fields);
    if (!res.error && bloomChanged) {
      try { await adminUpdateBloomStatus(id, clean.bloom_status); }
      catch (e) { res.error = e instanceof Error ? e.message : "Bloeistatus opslaan mislukt"; }
    }
    setSaving(false);
    if (res.error) { toast(res.error, "err"); return; }
    toast(id ? "Locatie bijgewerkt" : "Locatie aangemaakt");
    setEditing(null); setAdding(false); load();
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`"${title}" verwijderen?`)) return;
    const res = await adminDeleteLocation(id);
    if (res.error) { toast(res.error, "err"); return; }
    toast("Verwijderd"); load();
  }

  async function handleBloom(id: string, status: string) {
    try {
      await adminUpdateBloomStatus(id, status || null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Opslaan mislukt", "err"); return;
    }
    setLocations((prev) => prev.map((l) => l.id === id ? { ...l, bloom_status: status || null } : l));
    toast("Bloeistatus bijgewerkt");
  }

  const CAT_META: Record<string, { icon: LucideIcon; label: string; color: string }> = {
    flower_field: { icon: Flower2, label: "Bloemenvelden",    color: "bg-tulip-50 text-tulip-600 border-tulip-200"     },
    food:         { icon: Utensils, label: "Horeca",          color: "bg-orange-50 text-orange-700 border-orange-200" },
    attraction:   { icon: Landmark, label: "Attracties",     color: "bg-amber-50 text-amber-700 border-amber-200"   },
    photo_spot:   { icon: Camera, label: "Fotoplekken",     color: "bg-blue-50 text-blue-700 border-blue-200"     },
    parking:      { icon: SquareParking, label: "Parkeren",       color: "bg-gray-50 text-gray-600 border-gray-200"     },
    bike_rental:  { icon: Bike, label: "Fietsverhuur",    color: "bg-violet-50 text-violet-700 border-violet-200" },
    heritage:     { icon: Castle, label: "Historische plekken", color: "bg-amber-50 text-amber-800 border-amber-200" },
  };
  const CAT_ORDER = ["flower_field", "food", "attraction", "heritage", "photo_spot", "parking", "bike_rental"];

  const filtered = locations.filter((l) =>
    l.title?.toLowerCase().includes(search.toLowerCase()) ||
    l.category?.includes(search.toLowerCase())
  );

  // Groepeer gefilterde locaties per categorie
  const grouped = CAT_ORDER.reduce<Record<string, Rec[]>>((acc, cat) => {
    const items = filtered.filter((l) => l.category === cat);
    if (items.length) acc[cat] = items;
    return acc;
  }, {});
  // Locaties zonder bekende categorie
  const uncategorized = filtered.filter((l) => !CAT_ORDER.includes(l.category));

  const LocationRow = ({ loc }: { loc: Rec }) => (
    <tr key={loc.id} className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-900 max-w-[240px]">
        <p className="truncate">{loc.title}</p>
        <p className="text-[11px] text-gray-400 truncate">{loc.slug}</p>
      </td>
      <td className="px-4 py-3">
        {loc.category === "flower_field" ? (
          <select
            value={loc.bloom_status ?? ""}
            onChange={(e) => handleBloom(loc.id, e.target.value)}
            className="text-xs text-gray-900 border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-tulip-300"
          >
            <option value="">—</option>
            {BLOOM_OPTS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        ) : (() => {
          const s = getOpeningStatus(loc.opening_hours);
          if (s.type === "unknown") return <span className="text-xs text-gray-300">–</span>;
          if (s.type === "open")    return <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200">Geopend</span>;
          if (s.type === "opens_at") return <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">Gaat open om {s.time}</span>;
          return <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-600 border border-red-200">Gesloten</span>;
        })()}
      </td>
      <td className="px-4 py-3 text-center">
        <button onClick={async () => {
          const next = !loc.is_featured;
          setLocations(prev => prev.map(l => l.id === loc.id ? { ...l, is_featured: next } : l));
          const res = await adminSetFeatured("locations", loc.id, next);
          if (res.error) { setLocations(prev => prev.map(l => l.id === loc.id ? { ...l, is_featured: !next } : l)); toast(res.error, "err"); }
        }}
          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mx-auto transition-colors
            ${loc.is_featured ? "bg-tulip-500 border-tulip-500 text-white" : "border-gray-300 hover:border-tulip-400"}`}>
          {loc.is_featured && <Check size={11} />}
        </button>
      </td>
      <td className="px-4 py-3 text-center">
        <button onClick={async () => {
          const next = !loc.is_active;
          setLocations(prev => prev.map(l => l.id === loc.id ? { ...l, is_active: next } : l));
          const res = await adminUpdateLocation(loc.id, { is_active: next });
          if (res.error) { setLocations(prev => prev.map(l => l.id === loc.id ? { ...l, is_active: !next } : l)); toast(res.error, "err"); }
        }}
          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mx-auto transition-colors
            ${loc.is_active ? "bg-green-500 border-green-500 text-white" : "border-gray-300 hover:border-green-400"}`}>
          {loc.is_active && <Check size={11} />}
        </button>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => { setEditing(loc); setAdding(false); window.scrollTo(0, 0); }}
            className="p-1.5 text-gray-400 hover:text-tulip-500 hover:bg-tulip-50 rounded-lg transition-colors">
            <Pencil size={14} />
          </button>
          <button onClick={() => handleDelete(loc.id, loc.title)}
            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </td>
    </tr>
  );

  const CategoryTable = ({ cat, items }: { cat: string; items: Rec[] }) => {
    const [open, setOpen] = useState(true);
    const meta = CAT_META[cat] ?? { icon: MapPin, label: cat, color: "bg-gray-50 text-gray-600 border-gray-200" };
    return (
      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        {/* Sectie header */}
        <button
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center gap-3 px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors border-b border-gray-200"
        >
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${meta.color}`}>
            <meta.icon size={12} /> {meta.label}
          </span>
          <span className="text-xs text-gray-400 font-medium">{items.length} locaties</span>
          <span className="ml-auto text-gray-400">
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </button>

        {open && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[620px]">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gray-400 border-b border-gray-100">
                  <th className="px-4 py-2 text-left font-semibold">Naam</th>
                  <th className="px-4 py-2 text-left font-semibold">{cat === "flower_field" ? "Bloei" : "Status"}</th>
                  <th className="px-4 py-2 text-center font-semibold">Uitgelicht</th>
                  <th className="px-4 py-2 text-center font-semibold">Actief</th>
                  <th className="px-4 py-2 text-right font-semibold">Acties</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {items.map((loc) => <LocationRow key={loc.id} loc={loc} />)}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Zoek locaties…" className={`${inputCls} flex-1`} />
        <button onClick={() => { setAdding(true); setEditing(null); }}
          className="flex items-center gap-1.5 px-3 py-2 bg-tulip-500 text-white text-sm font-bold rounded-xl hover:bg-tulip-600 flex-shrink-0">
          <Plus size={15} /> Nieuw
        </button>
        <button onClick={load} className="p-2 text-gray-400 hover:text-gray-700">
          {isPending ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </button>
      </div>

      {/* Add / Edit form */}
      {adding && (
        <LocationForm initial={{}} onSave={handleSave} onCancel={() => setAdding(false)} busy={saving} />
      )}
      {editing && (
        <LocationForm initial={editing} onSave={handleSave} onCancel={() => setEditing(null)} busy={saving} />
      )}

      {/* Groepen per categorie */}
      {filtered.length === 0 && (
        <p className="text-center text-gray-400 py-8 text-sm">Geen locaties gevonden</p>
      )}
      {Object.entries(grouped).map(([cat, items]) => (
        <CategoryTable key={cat} cat={cat} items={items} />
      ))}
      {uncategorized.length > 0 && (
        <CategoryTable cat="other" items={uncategorized} />
      )}

      <p className="text-xs text-gray-400 text-right">{filtered.length} van {locations.length} locaties</p>
    </div>
  );
}

// ─── Route form ───────────────────────────────────────────────────────────────

const EMPTY_ROUTE: Rec = {
  title: "", slug: "", description: "", route_type: "",
  duration_minutes: "", distance_km: "", cover_image_url: "",
  image_credit_name: "", image_credit_url: "",
  activity: "", difficulty: "",
  distance_category: [], target_audience: [], environment: [], themes: [],
  is_featured: false, is_active: true,
};

interface StopRow {
  id: string;
  sort_order: number;
  location_id: string;
  locations: { id: string; title: string; image_url: string | null; category: string };
}

function RouteStopsEditor({ routeId, allLocations }: { routeId: string; allLocations: Rec[] }) {
  const [stops, setStops]     = useState<StopRow[]>([]);
  const [addLocId, setAddLocId] = useState("");
  const [busy, setBusy]       = useState(false);

  const load = useCallback(async () => {
    const data = await adminGetRouteStops(routeId);
    setStops(data as StopRow[]);
  }, [routeId]);

  useEffect(() => { load(); }, [load]);

  async function addStop() {
    if (!addLocId) return;
    setBusy(true);
    await adminAddRouteStop(routeId, addLocId, stops.length + 1);
    setAddLocId(""); await load(); setBusy(false);
  }

  async function removeStop(id: string) {
    setBusy(true);
    await adminRemoveRouteStop(id); await load(); setBusy(false);
  }

  async function move(idx: number, dir: -1 | 1) {
    const reordered = [...stops];
    const swap = idx + dir;
    if (swap < 0 || swap >= reordered.length) return;
    [reordered[idx], reordered[swap]] = [reordered[swap], reordered[idx]];
    const withOrder = reordered.map((s, i) => ({ ...s, sort_order: i + 1 }));
    setStops(withOrder);
    setBusy(true);
    await adminReorderStops(withOrder.map((s) => ({ id: s.id, sort_order: s.sort_order })));
    setBusy(false);
  }

  const usedIds = new Set(stops.map((s) => s.location_id));

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Stops ({stops.length})</p>

      {stops.map((stop, i) => (
        <div key={stop.id} className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2">
          <span className="w-6 h-6 rounded-full bg-tulip-500 text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0">
            {i + 1}
          </span>
          <span className="flex-1 text-sm font-medium text-gray-800 truncate">{stop.locations.title}</span>
          <div className="flex items-center gap-0.5">
            <button onClick={() => move(i, -1)} disabled={i === 0 || busy}
              className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30">
              <ChevronUp size={14} />
            </button>
            <button onClick={() => move(i, 1)} disabled={i === stops.length - 1 || busy}
              className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30">
              <ChevronDown size={14} />
            </button>
            <button onClick={() => removeStop(stop.id)} disabled={busy}
              className="p-1 text-red-400 hover:text-red-600 disabled:opacity-30">
              <X size={14} />
            </button>
          </div>
        </div>
      ))}

      <div className="flex gap-2">
        <select value={addLocId} onChange={(e) => setAddLocId(e.target.value)}
          className={`${inputCls} flex-1 text-xs`}>
          <option value="">Stop toevoegen…</option>
          {allLocations.filter((l) => !usedIds.has(l.id)).map((l) => (
            <option key={l.id} value={l.id}>{l.title}</option>
          ))}
        </select>
        <button onClick={addStop} disabled={!addLocId || busy}
          className="px-3 py-2 bg-tulip-100 text-tulip-600 text-xs font-bold rounded-xl hover:bg-tulip-200 disabled:opacity-40 flex items-center gap-1">
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Toevoegen
        </button>
      </div>
    </div>
  );
}

function RouteForm({
  initial, allLocations, onSave, onCancel, busy,
}: { initial: Rec; allLocations: Rec[]; onSave: (d: Rec) => void; onCancel: () => void; busy: boolean }) {
  const [d, setD] = useState<Rec>({ ...EMPTY_ROUTE, ...initial });
  const set = (k: string) => (v: string | boolean) => setD((p: Rec) => ({ ...p, [k]: v }));
  const setList = (k: string) => (v: string[]) => setD((p: Rec) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!d.slug && d.title) setD((p: Rec) => ({ ...p, slug: slugify(d.title) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.title]);

  return (
    <div className="bg-white border border-tulip-100 rounded-2xl p-5 shadow-sm space-y-4">
      <h3 className="font-extrabold text-gray-900">{d.id ? "Route bewerken" : "Nieuwe route"}</h3>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Titel *"><Input value={d.title} onChange={set("title")} /></Field>
        <Field label="Slug"><Input value={d.slug} onChange={set("slug")} /></Field>
        <Field label="Routetype"><Select value={d.route_type} onChange={set("route_type")} options={ROUTE_TYPES} /></Field>
        <Field label="Duur (min)"><Input value={d.duration_minutes} onChange={set("duration_minutes")} type="number" /></Field>
        <Field label="Afstand (km)"><Input value={d.distance_km} onChange={set("distance_km")} type="number" /></Field>
        <Field label="Omslagfoto-URL"><Input value={d.cover_image_url} onChange={set("cover_image_url")} placeholder="https://…" /></Field>
        <Field label="Foto: naam fotograaf"><Input value={d.image_credit_name} onChange={set("image_credit_name")} placeholder="bijv. Lily" /></Field>
        <Field label="Foto: link fotograaf"><Input value={d.image_credit_url} onChange={set("image_credit_url")} placeholder="https://unsplash.com/@…" /></Field>
      </div>

      <Field label="Beschrijving"><Textarea value={d.description} onChange={set("description")} rows={3} /></Field>

      <div className="space-y-3 rounded-xl bg-gray-50 p-3">
        <p className="text-xs text-gray-500">Filters op de routespagina — zonder activiteit staat de route alleen onder &ldquo;Alle&rdquo;.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Activiteit"><Select value={d.activity} onChange={set("activity")} options={ROUTE_ACTIVITIES} /></Field>
          <Field label="Moeilijkheid"><Select value={d.difficulty} onChange={set("difficulty")} options={ROUTE_DIFFICULTIES} /></Field>
        </div>
        <Field label="Afstand"><MultiChips value={d.distance_category} onChange={setList("distance_category")} options={ROUTE_DISTANCES} /></Field>
        <Field label="Doelgroep"><MultiChips value={d.target_audience} onChange={setList("target_audience")} options={ROUTE_AUDIENCES} /></Field>
        <Field label="Omgeving"><MultiChips value={d.environment} onChange={setList("environment")} options={ROUTE_ENVIRONMENTS} /></Field>
        <Field label="Thema"><MultiChips value={d.themes} onChange={setList("themes")} options={ROUTE_THEMES} /></Field>
      </div>

      <div className="flex gap-6">
        <Toggle checked={!!d.is_featured} onChange={set("is_featured")} label="Uitgelicht" />
        <Toggle checked={!!d.is_active}   onChange={set("is_active")}   label="Actief"   />
      </div>

      {d.id && (
        <RouteStopsEditor routeId={d.id} allLocations={allLocations} />
      )}
      {!d.id && (
        <p className="text-xs text-gray-400 flex items-center gap-1.5">
          <MapPin size={11} /> Sla de route eerst op, daarna kun je stops toevoegen.
        </p>
      )}

      <div className="flex gap-2 pt-1">
        <button onClick={() => onSave(d)} disabled={busy || !d.title}
          className="flex items-center gap-2 px-4 py-2 bg-tulip-500 text-white text-sm font-bold rounded-xl hover:bg-tulip-600 disabled:opacity-40 transition-all">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Opslaan
        </button>
        <button onClick={onCancel} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200">
          Annuleren
        </button>
      </div>
    </div>
  );
}

// ─── Routes section ───────────────────────────────────────────────────────────

function RoutesSection({ toast }: { toast: (msg: string, type?: "ok" | "err") => void }) {
  const [routes, setRoutes]   = useState<Rec[]>([]);
  const [locations, setLocs]  = useState<Rec[]>([]);
  const [editing, setEditing] = useState<Rec | null>(null);
  const [adding, setAdding]   = useState(false);
  const [saving, setSaving]   = useState(false);
  const [isPending, startT]   = useTransition();

  const load = useCallback(() => {
    startT(async () => {
      const [r, l] = await Promise.all([adminGetRoutes(), adminGetLocations()]);
      setRoutes(r); setLocs(l);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSave(data: Rec) {
    setSaving(true);
    const clean: Rec = {
      ...data,
      duration_minutes: data.duration_minutes !== "" ? parseInt(data.duration_minutes) : null,
      distance_km:      data.distance_km      !== "" ? parseFloat(data.distance_km)    : null,
      route_type: data.route_type || null,
      activity:   data.activity   || null,
      difficulty: data.difficulty || null,
      image_credit_name: data.image_credit_name?.trim() || null,
      image_credit_url:  data.image_credit_url?.trim()  || null,
      ...Object.fromEntries(
        ["distance_category", "target_audience", "environment", "themes"]
          .map((k) => [k, data[k]?.length ? data[k] : null]),
      ),
    };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, created_at, ...fields } = clean;
    let res;
    if (id) {
      res = await adminUpdateRoute(id, fields);
    } else {
      const r = await adminCreateRoute(fields);
      res = r;
      if (r.id && !r.error) {
        setSaving(false);
        setAdding(false);
        setEditing({ ...clean, id: r.id });
        toast("Route aangemaakt — voeg hieronder stops toe");
        load();
        return;
      }
    }
    setSaving(false);
    if (res.error) { toast(res.error, "err"); return; }
    toast("Route opgeslagen");
    setEditing(null); setAdding(false); load();
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`"${title}" verwijderen? De stops gaan ook weg.`)) return;
    const res = await adminDeleteRoute(id);
    if (res.error) { toast(res.error, "err"); return; }
    toast("Verwijderd"); load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-bold text-gray-600 flex-1">{routes.length} routes</h2>
        <button onClick={() => { setAdding(true); setEditing(null); }}
          className="flex items-center gap-1.5 px-3 py-2 bg-tulip-500 text-white text-sm font-bold rounded-xl hover:bg-tulip-600">
          <Plus size={15} /> Nieuw
        </button>
        <button onClick={load} className="p-2 text-gray-400 hover:text-gray-700">
          {isPending ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </button>
      </div>

      {adding  && <RouteForm initial={{}}      allLocations={locations} onSave={handleSave} onCancel={() => setAdding(false)}  busy={saving} />}
      {editing && <RouteForm initial={editing} allLocations={locations} onSave={handleSave} onCancel={() => setEditing(null)} busy={saving} />}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm min-w-[600px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 text-left font-semibold">Titel</th>
              <th className="px-4 py-3 text-left font-semibold">Type</th>
              <th className="px-4 py-3 text-left font-semibold">Afstand / tijd</th>
              <th className="px-4 py-3 text-center font-semibold">Uitgelicht</th>
              <th className="px-4 py-3 text-center font-semibold">Actief</th>
              <th className="px-4 py-3 text-right font-semibold">Acties</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {routes.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400 text-sm">Nog geen routes</td></tr>
            )}
            {routes.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-900 max-w-[200px]">
                  <p className="truncate">{r.title}</p>
                  <p className="text-[11px] text-gray-400 truncate">{r.slug}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">{r.activity ?? r.route_type ?? "—"}</span>
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {r.distance_km ? `${r.distance_km} km` : "—"} &nbsp;
                  {r.duration_minutes ? `${r.duration_minutes} min` : ""}
                </td>
                <td className="px-4 py-3 text-center">
                  <button onClick={async () => {
                    const next = !r.is_featured;
                    setRoutes(prev => prev.map(x => x.id === r.id ? { ...x, is_featured: next } : x));
                    const res = await adminSetFeatured("routes", r.id, next);
                    if (res.error) { setRoutes(prev => prev.map(x => x.id === r.id ? { ...x, is_featured: !next } : x)); toast(res.error, "err"); }
                  }}
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mx-auto transition-colors
                      ${r.is_featured ? "bg-tulip-500 border-tulip-500 text-white" : "border-gray-300 hover:border-tulip-400"}`}>
                    {r.is_featured && <Check size={11} />}
                  </button>
                </td>
                <td className="px-4 py-3 text-center">
                  <button onClick={async () => {
                    const next = !r.is_active;
                    setRoutes(prev => prev.map(x => x.id === r.id ? { ...x, is_active: next } : x));
                    const res = await adminUpdateRoute(r.id, { is_active: next });
                    if (res.error) { setRoutes(prev => prev.map(x => x.id === r.id ? { ...x, is_active: !next } : x)); toast(res.error, "err"); }
                  }}
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mx-auto transition-colors
                      ${r.is_active ? "bg-green-500 border-green-500 text-white" : "border-gray-300 hover:border-green-400"}`}>
                    {r.is_active && <Check size={11} />}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => { setEditing(r); setAdding(false); window.scrollTo(0, 0); }}
                      className="p-1.5 text-gray-400 hover:text-tulip-500 hover:bg-tulip-50 rounded-lg transition-colors">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => handleDelete(r.id, r.title)}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Home / Featured section ──────────────────────────────────────────────────

// Kiesbare secties (homepage_picks.section_key). Bij category toont de
// zoeklijst alleen locaties van die categorie.
const HOME_SECTIONS = [
  { key: "best_blooms", label: "Beste bloei",    category: null,          mode: "vervangt", hint: "locaties met bloom_status peak of blooming (uitgelicht eerst)" },
  { key: "recommended", label: "Aanbevolen",     category: null,          mode: "vervangt", hint: "op basis van de onboarding-voorkeuren van de bezoeker" },
  { key: "horeca",      label: "Eten & drinken", category: "food",        mode: "eerst",    hint: "alle horeca, uitgelicht eerst, dan met foto" },
  { key: "photo_spots", label: "Fotoplekken",    category: "photo_spot",  mode: "vervangt", hint: "alle locaties met categorie photo_spot" },
  { key: "bike_rental", label: "Fietsverhuur",   category: "bike_rental", mode: "eerst",    hint: "alle fietsverhuur, uitgelicht eerst, dan met foto" },
] as const;
type SectionKey = typeof HOME_SECTIONS[number]["key"];
const EMPTY_PICKS = Object.fromEntries(HOME_SECTIONS.map((s) => [s.key, [] as string[]])) as Record<SectionKey, string[]>;

// Alle blokken van de Home-pagina, in de volgorde waarin ze verschijnen.
// target: welke sectie hieronder (of de routelijst) het blok stuurt.
type HomeBlock = { name: string; when: string; source: string; target?: SectionKey | "routes" };
const HOME_BLOCKS: HomeBlock[] = [
  { name: "Zoeken en Bij mij",      when: "Altijd",                     source: "Vast; zoekt in alle actieve locaties" },
  { name: "Fietsverhuur-knop",      when: "Altijd",                     source: "Lijst van fietsverhuur",                         target: "bike_rental" },
  { name: "Locatietoestemming",     when: "Tot de bezoeker kiest",      source: "Vast" },
  { name: "Aftellen naar het seizoen", when: "Juni t/m januari",        source: "Vast" },
  { name: "Velden ontdekken (swipe)", when: "Altijd",                   source: "Vast; kaarten komen uit de Velden-data" },
  { name: "Weer",                   when: "Altijd",                     source: "Automatisch, op locatie van de bezoeker" },
  { name: "Bloemencorso live",      when: "Rond het Bloemencorso",      source: "Automatisch; goedgekeurde foto's uit de Foto's-tab" },
  { name: "Premium-banner",         when: "Alleen zonder premium",      source: "Vast" },
  { name: "Beste bloei",            when: "Februari t/m mei",           source: "Sectie",                                         target: "best_blooms" },
  { name: "Aanbevolen / Ontdek",    when: "Altijd",                     source: "Sectie",                                         target: "recommended" },
  { name: "Routes",                 when: "Altijd",                     source: "Uitgelichte routes, of gefilterd op voorkeuren",  target: "routes" },
  { name: "Eten & drinken",         when: "Altijd",                     source: "Sectie",                                         target: "horeca" },
  { name: "Fotoplekken",            when: "Altijd",                     source: "Sectie",                                         target: "photo_spots" },
];

function HomeSection({ toast }: { toast: (msg: string, type?: "ok" | "err") => void }) {
  const [allLocations, setAllLocations] = useState<Rec[]>([]);
  const [routes,       setRoutes]       = useState<Rec[]>([]);
  const [picks,        setPicks]        = useState<Record<SectionKey, string[]>>(EMPTY_PICKS);
  const [activeSection, setActiveSection] = useState<SectionKey>("best_blooms");
  const [searchQuery,   setSearchQuery]   = useState("");
  const [showPicker,    setShowPicker]    = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [loaded,        setLoaded]        = useState(false);
  const [showRoutes,    setShowRoutes]    = useState(false);

  useEffect(() => {
    (async () => {
      const [locs, rts, pickMap] = await Promise.all([
        adminGetLocations(), adminGetRoutes(), adminGetAllHomepagePicks(),
      ]);
      setAllLocations(locs);
      setRoutes(rts);
      setPicks(Object.fromEntries(HOME_SECTIONS.map((s) => [s.key, pickMap[s.key] ?? []])) as Record<SectionKey, string[]>);
      setLoaded(true);
    })();
  }, []);

  async function save(section: SectionKey, ids: string[]) {
    setSaving(true);
    try {
      const res = await adminSetHomepagePicks(section, ids);
      if (res.error) toast("Opslaan mislukt: " + res.error, "err");
      else toast("Opgeslagen");
    } catch (e) {
      console.error("adminSetHomepagePicks fout:", e);
      toast("Opslaan mislukt", "err");
    } finally {
      setSaving(false);
    }
  }

  function addPick(locationId: string) {
    if (picks[activeSection].includes(locationId)) return;
    const newIds = [...picks[activeSection], locationId];
    const next = { ...picks, [activeSection]: newIds };
    setPicks(next);
    save(activeSection, newIds);
    setShowPicker(false);
    setSearchQuery("");
  }

  function removePick(locationId: string) {
    const newIds = picks[activeSection].filter((id) => id !== locationId);
    const next = { ...picks, [activeSection]: newIds };
    setPicks(next);
    save(activeSection, newIds);
  }

  function movePick(locationId: string, dir: "up" | "down") {
    const arr = [...picks[activeSection]];
    const idx = arr.indexOf(locationId);
    if (dir === "up"   && idx > 0)              [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]];
    if (dir === "down" && idx < arr.length - 1) [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
    const next = { ...picks, [activeSection]: arr };
    setPicks(next);
    save(activeSection, arr);
  }

  async function toggleFeatured(id: string, current: boolean) {
    await adminSetFeatured("routes", id, !current);
    toast(!current ? "Uitgelicht" : "Niet meer uitgelicht");
    const rts = await adminGetRoutes();
    setRoutes(rts);
  }

  // Helpers
  const currentPickIds   = picks[activeSection];
  const currentPickLocs  = currentPickIds
    .map((id) => allLocations.find((l) => l.id === id))
    .filter(Boolean) as Rec[];

  const section = HOME_SECTIONS.find((s) => s.key === activeSection)!;

  const searchResults = useMemo(() => {
    const pool = section.category ? allLocations.filter((l) => l.category === section.category) : allLocations;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return pool.slice(0, 30);
    return pool.filter(
      (l) => l.title.toLowerCase().includes(q) || l.address?.toLowerCase().includes(q)
    ).slice(0, 40);
  }, [searchQuery, allLocations, section]);

  function openTarget(target: SectionKey | "routes") {
    if (target === "routes") {
      setShowRoutes(true);
      requestAnimationFrame(() => document.getElementById("home-routes")?.scrollIntoView({ behavior: "smooth", block: "start" }));
      return;
    }
    setActiveSection(target);
    setShowPicker(false);
    setSearchQuery("");
    requestAnimationFrame(() => document.getElementById("home-sections")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function blockStatus(target?: SectionKey | "routes"): { text: string; tone: "manual" | "auto" | "fixed" } {
    if (!target) return { text: "Vast", tone: "fixed" };
    if (target === "routes") {
      const n = routes.filter((r) => r.is_featured).length;
      return n ? { text: `${n} uitgelicht`, tone: "manual" } : { text: "Automatisch", tone: "auto" };
    }
    const n = picks[target].length;
    return n ? { text: `${n} gekozen`, tone: "manual" } : { text: "Automatisch", tone: "auto" };
  }

  if (!loaded) {
    return <p className="text-xs text-gray-400 flex items-center gap-1.5 py-6"><Loader2 size={13} className="animate-spin" /> Laden…</p>;
  }

  return (
    <div className="space-y-8">

      {/* ── Overzicht van de Home-pagina ── */}
      <div>
        <h3 className="text-sm font-extrabold text-gray-700 uppercase tracking-wide mb-1">
          <LayoutList size={14} className="inline -mt-0.5 mr-1.5" />Home-pagina van boven naar beneden
        </h3>
        <p className="text-xs text-gray-400 mb-3">Wat er op Home staat, wanneer, en waar je het aanpast.</p>
        <ol className="bg-white rounded-2xl border border-gray-200 shadow-sm divide-y divide-gray-100">
          {HOME_BLOCKS.map((b, i) => {
            const status = blockStatus(b.target);
            const sectionHint = b.target && b.target !== "routes" ? HOME_SECTIONS.find((x) => x.key === b.target)?.label : null;
            return (
              <li key={b.name} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-5 text-[11px] font-bold text-gray-300 text-right flex-shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{b.name}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {b.when} · {sectionHint ? `Sectie "${sectionHint}"` : b.source}
                  </p>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                  status.tone === "manual" ? "bg-tulip-100 text-tulip-500"
                    : status.tone === "auto" ? "bg-gray-100 text-gray-500"
                    : "bg-gray-50 text-gray-300"
                }`}>
                  {status.text}
                </span>
                {b.target ? (
                  <button
                    type="button"
                    onClick={() => openTarget(b.target!)}
                    className="flex-shrink-0 text-xs font-semibold text-tulip-500 hover:text-tulip-600 px-2 py-1 rounded-lg hover:bg-tulip-50"
                  >
                    Aanpassen
                  </button>
                ) : (
                  <span className="flex-shrink-0 w-[70px]" aria-hidden />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* ── Locaties per sectie ── */}
      <div id="home-sections" className="scroll-mt-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-gray-700 uppercase tracking-wide">
            <Home size={14} className="inline -mt-0.5 mr-1.5" />Locaties per sectie
          </h3>
          {saving && <p className="text-xs text-gray-400 flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> Opslaan…</p>}
        </div>

        {/* Section tabs */}
        <div className="flex gap-2 mb-4 flex-wrap">
          {HOME_SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => { setActiveSection(s.key); setShowPicker(false); setSearchQuery(""); }}
              className={`px-3 py-1.5 rounded-xl text-sm font-semibold transition-all ${
                activeSection === s.key
                  ? "bg-tulip-500 text-white shadow-sm"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {s.label}
              {picks[s.key].length > 0 && (
                <span className={`ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  activeSection === s.key ? "bg-white/25 text-white" : "bg-tulip-100 text-tulip-500"
                }`}>
                  {picks[s.key].length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Fallback hint */}
        <p className="text-xs text-gray-400 mb-3 flex items-center gap-1.5">
          <Info size={12} className="text-gray-300" />
          {currentPickIds.length === 0
            ? <span><strong className="text-gray-500">Automatisch</strong> — {section.hint}</span>
            : <span>
                {currentPickIds.length} locatie{currentPickIds.length !== 1 ? "s" : ""} handmatig geselecteerd
                {section.mode === "eerst"
                  ? " — staan bovenaan, de rest volgt automatisch"
                  : " — Home toont alleen deze"}
              </span>
          }
        </p>

        {/* Picked locations */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm divide-y divide-gray-100 mb-3">
          {currentPickLocs.length === 0 && (
            <p className="px-4 py-5 text-sm text-gray-400 text-center">
              Geen handmatige selectie — homepage gebruikt automatische filtering
            </p>
          )}
          {currentPickLocs.map((loc, idx) => (
            <div key={loc.id} className="flex items-center gap-3 px-4 py-3">
              {/* Reorder */}
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => movePick(loc.id, "up")}
                  disabled={idx === 0}
                  className="text-gray-300 hover:text-gray-600 disabled:opacity-20 transition-colors"
                >
                  <ChevronUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => movePick(loc.id, "down")}
                  disabled={idx === currentPickLocs.length - 1}
                  className="text-gray-300 hover:text-gray-600 disabled:opacity-20 transition-colors"
                >
                  <ChevronDown size={14} />
                </button>
              </div>

              {/* Order number */}
              <span className="w-5 text-[11px] font-bold text-gray-300 text-right flex-shrink-0">{idx + 1}</span>

              {/* Thumbnail */}
              {loc.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={loc.image_url} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0"><ImageOff size={16} className="text-gray-300" /></div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{loc.title}</p>
                <p className="text-xs text-gray-400 truncate">
                  {loc.category} · {loc.bloom_status ?? "geen bloei"} · {loc.address ?? "—"}
                </p>
              </div>

              {/* Remove */}
              <button
                type="button"
                onClick={() => removePick(loc.id)}
                className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-all"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* Add button / picker */}
        {!showPicker ? (
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-tulip-500 border-2 border-dashed border-tulip-200 rounded-xl hover:border-tulip-400 hover:bg-tulip-50 transition-all w-full justify-center"
          >
            <Plus size={15} /> Locatie toevoegen
          </button>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Search header */}
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Zoek locatie…"
                className="flex-1 text-sm text-gray-900 bg-transparent outline-none placeholder-gray-300"
              />
              <button type="button" onClick={() => { setShowPicker(false); setSearchQuery(""); }} className="text-gray-300 hover:text-gray-500">
                <X size={15} />
              </button>
            </div>
            {/* Results */}
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
              {searchResults.map((loc) => {
                const already = currentPickIds.includes(loc.id);
                return (
                  <button
                    type="button"
                    key={loc.id}
                    onClick={() => !already && addPick(loc.id)}
                    disabled={already}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      already ? "opacity-40 cursor-default" : "hover:bg-tulip-50"
                    }`}
                  >
                    {loc.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={loc.image_url} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0"><ImageOff size={14} className="text-gray-300" /></div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{loc.title}</p>
                      <p className="text-xs text-gray-400">{loc.category} · {loc.bloom_status ?? "—"}</p>
                    </div>
                    {already
                      ? <Check size={13} className="text-gray-300 flex-shrink-0" />
                      : <Plus size={13} className="text-tulip-400 flex-shrink-0" />
                    }
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Featured routes ── */}
      <div id="home-routes" className="scroll-mt-4">
        <button
          type="button"
          onClick={() => setShowRoutes((v) => !v)}
          className="w-full flex items-center justify-between mb-3"
        >
          <h3 className="text-sm font-extrabold text-gray-700 uppercase tracking-wide">
            <Map size={14} className="inline -mt-0.5 mr-1.5" />Routes op Home: uitgelicht ({routes.filter((r) => r.is_featured).length})
          </h3>
          <ChevronDown
            size={16}
            className={`text-gray-400 transition-transform duration-200 ${showRoutes ? "rotate-180" : ""}`}
          />
        </button>
        {showRoutes && (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm divide-y divide-gray-100">
            {routes.length === 0 && <p className="p-4 text-sm text-gray-400">Nog geen routes</p>}
            {routes.map((route) => (
              <label key={route.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors">
                <input
                  type="checkbox" checked={!!route.is_featured}
                  onChange={() => toggleFeatured(route.id, route.is_featured)}
                  className="w-4 h-4 accent-tulip-500 rounded"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{route.title}</p>
                  <p className="text-xs text-gray-400">{route.route_type} · {route.distance_km ? `${route.distance_km} km` : "—"}</p>
                </div>
                {route.is_featured && (
                  <span className="text-[10px] font-bold bg-tulip-100 text-tulip-500 px-2 py-0.5 rounded-full">Uitgelicht</span>
                )}
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Login gate ───────────────────────────────────────────────────────────────

const LOGIN_ERRORS: Record<string, string> = {
  no_session: "De inloglink is verlopen of ongeldig. Vraag een nieuwe aan.",
  no_admin:   "Dit e-mailadres heeft geen admin-toegang.",
};

// Inloggen met een e-maillink; /admin/auth/callback zet daarna de admin-sessie.
// We melden altijd "verstuurd", ook voor onbekende adressen, zodat de pagina
// niet verraadt welke adressen admin zijn.
function LoginGate() {
  const [email, setEmail] = useState("");
  const [sent, setSent]   = useState(false);
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error") ?? "";
    setError(LOGIN_ERRORS[code] ?? null);
  }, []);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const { error: sendError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/admin/auth/callback` },
    });
    setBusy(false);
    if (sendError) setError("Kon geen inloglink versturen. Probeer het opnieuw.");
    else setSent(true);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-6">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-xl p-8 border border-gray-100">
        <div className="text-center mb-8">
          {/* logo.png heeft veel transparante rand: zelfde uitsnede als op Home */}
          <div className="relative h-[57px] w-[184px] mx-auto">
            <Image src="/logo.png" alt="TulipDay" width={334} height={223} priority
                   className="pointer-events-none absolute left-[-68px] top-[-78px] w-[334px] max-w-none h-auto" />
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900 mt-3">Admin</h1>
          <p className="text-sm text-gray-400 mt-1">
            {sent ? "Check je mail" : "Je krijgt een inloglink per e-mail"}
          </p>
        </div>
        {sent ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-gray-600 break-words">
              Als <strong>{email.trim()}</strong> admin-toegang heeft, staat de inloglink nu in je mail.
            </p>
            <button type="button" onClick={() => { setSent(false); setEmail(""); }}
              className="text-sm font-semibold text-gray-500 hover:text-gray-800">
              Ander e-mailadres
            </button>
          </div>
        ) : (
          <form onSubmit={handle} className="space-y-4">
            <input
              type="email" required autoComplete="email" inputMode="email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="naam@voorbeeld.nl" autoFocus
              className={`${inputCls} ${error ? "border-red-400 bg-red-50" : ""}`}
            />
            {error && (
              <p role="alert" className="text-xs text-red-600 flex items-center gap-1.5">
                <AlertCircle size={12} /> {error}
              </p>
            )}
            <button type="submit" disabled={busy || !email}
              className="w-full py-3 bg-tulip-500 text-white font-bold rounded-xl hover:bg-tulip-600
                         disabled:opacity-40 transition-all flex items-center justify-center gap-2">
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              Stuur inloglink
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

// ─── Bloom section ────────────────────────────────────────────────────────────

// Labels gelijk aan messages/nl.json → bloom.<status>
const BLOOM_OPTS_NL: { value: string; label: string; color: string }[] = [
  { value: "peak",     label: "Volle bloei",    color: "bg-green-100 text-green-800 border-green-300"  },
  { value: "blooming", label: "In bloei",       color: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  { value: "early",    label: "Bijna in bloei", color: "bg-amber-100 text-amber-800 border-amber-300"  },
  { value: "ending",   label: "Uitbloeiend",    color: "bg-red-100 text-red-700 border-red-300"        },
];

function BloomBadge({ status }: { status: string }) {
  const opt = BLOOM_OPTS_NL.find(o => o.value === status);
  if (!opt) return <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-gray-50 text-gray-500 border-gray-200">Geen status</span>;
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${opt.color}`}>
      {opt.label}
    </span>
  );
}

function BloomSection({ toast }: { toast: (msg: string, type?: "ok" | "err") => void }) {
  const [locations, setLocations] = useState<Rec[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState("");
  const [selected, setSelected]   = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState("blooming");
  const [isPending, startT]       = useTransition();

  const load = useCallback(() => {
    startT(async () => {
      setLoading(true);
      const data = await adminGetLocations();
      setLocations(data.filter((l: Rec) => l.category === "flower_field" || l.bloom_status));
      setLoading(false);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search) return locations;
    const q = search.toLowerCase();
    return locations.filter((l: Rec) => l.title?.toLowerCase().includes(q) || l.address?.toLowerCase().includes(q));
  }, [locations, search]);

  // Groepeer op huidige status
  const grouped = useMemo(() => {
    const map: Record<string, Rec[]> = { peak: [], blooming: [], early: [], ending: [], "": [] };
    for (const loc of filtered) {
      const s = loc.bloom_status ?? "";
      (map[s] ?? map[""]).push(loc);
    }
    return map;
  }, [filtered]);

  async function handleSingleUpdate(id: string, status: string) {
    try {
      await adminUpdateBloomStatus(id, status || null);
      setLocations(prev => prev.map(l => l.id === id ? { ...l, bloom_status: status || null } : l));
    } catch {
      toast("Fout bij opslaan", "err");
    }
  }

  async function handleBulkUpdate() {
    if (selected.size === 0) { toast("Geen locaties geselecteerd", "err"); return; }
    try {
      await adminBulkUpdateBloomStatus(Array.from(selected), bulkStatus || null);
      setLocations(prev => prev.map(l => selected.has(l.id) ? { ...l, bloom_status: bulkStatus || null } : l));
      setSelected(new Set());
      toast(`${selected.size} locaties bijgewerkt`);
    } catch {
      toast("Fout bij bulk update", "err");
    }
  }

  function toggleSelect(id: string) {
    setSelected(prev => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });
  }

  function selectAll() {
    setSelected(new Set(filtered.map((l: Rec) => l.id)));
  }

  const bloomOrder = ["peak", "blooming", "early", "ending", ""];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-gray-900">Bloei-status beheer</h2>
        <button onClick={load} disabled={isPending} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 font-semibold transition-colors">
          <RefreshCw size={13} className={isPending ? "animate-spin" : ""} /> Vernieuwen
        </button>
      </div>

      {!isBloomSeason() && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          Buiten het bloeiseizoen (februari t/m mei). Gebruikers kunnen nu niet melden en op 1 juni
          worden alle statussen leeggemaakt.
        </p>
      )}

      <p className="text-xs text-gray-500">
        Statussen schuiven elke nacht vanzelf door zonder nieuwe melding: bijna in bloei → in bloei na 5 dagen,
        → volle bloei na 4, → uitbloeiend na 5, daarna na 7 dagen leeg. Een wijziging hier zet de klok op nul.
      </p>

      {/* Zoek + bulk */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Zoek op naam of adres…"
          className={`${inputCls} flex-1`}
        />
        <div className="flex gap-2 items-center">
          <select value={bulkStatus} onChange={e => setBulkStatus(e.target.value)} className={`${inputCls} w-36`}>
            {BLOOM_OPTS_NL.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            <option value="">Geen status</option>
          </select>
          <button onClick={handleBulkUpdate} disabled={selected.size === 0}
            className="px-3 py-2 bg-tulip-500 text-white text-sm font-bold rounded-xl hover:bg-tulip-600 disabled:opacity-40 whitespace-nowrap transition-colors">
            Zet {selected.size > 0 ? `(${selected.size})` : "selectie"}
          </button>
          <button onClick={selectAll} className="px-3 py-2 bg-gray-100 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-200 transition-colors">
            Alles
          </button>
        </div>
      </div>

      {/* Statusoverzicht */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {BLOOM_OPTS_NL.map(opt => {
          const count = (grouped[opt.value] ?? []).length;
          return (
            <div key={opt.value} className="bg-white rounded-xl border border-gray-200 p-3 text-center">
              <p className="text-2xl font-extrabold text-gray-900">{count}</p>
              <BloomBadge status={opt.value} />
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 size={28} className="text-tulip-400 animate-spin" /></div>
      ) : (
        <div className="space-y-6">
          {bloomOrder.filter(s => (grouped[s] ?? []).length > 0).map(statusKey => (
            <div key={statusKey}>
              <div className="flex items-center gap-2 mb-2">
                <BloomBadge status={statusKey} />
                <span className="text-xs text-gray-400">{(grouped[statusKey] ?? []).length} locaties</span>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50 overflow-hidden">
                {(grouped[statusKey] ?? []).map((loc: Rec) => (
                  <div
                    key={loc.id}
                    onClick={() => toggleSelect(loc.id)}
                    className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors
                      ${selected.has(loc.id) ? "bg-tulip-50" : "hover:bg-gray-50"}`}
                  >
                    {/* Checkbox */}
                    <div className={`w-4 h-4 rounded border-2 flex-shrink-0 flex items-center justify-center transition-colors
                      ${selected.has(loc.id) ? "bg-tulip-500 border-tulip-500" : "border-gray-300"}`}>
                      {selected.has(loc.id) && <Check size={10} className="text-white" />}
                    </div>

                    {/* Naam */}
                    <p className="text-sm font-semibold text-gray-800 flex-1 truncate">{loc.title}</p>

                    {/* Status dropdown */}
                    <select
                      value={loc.bloom_status ?? ""}
                      onClick={e => e.stopPropagation()}
                      onChange={e => handleSingleUpdate(loc.id, e.target.value)}
                      className="text-xs text-gray-900 border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-tulip-300"
                    >
                      {BLOOM_OPTS_NL.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      <option value="">Geen status</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Photos section ───────────────────────────────────────────────────────────

const REJECTION_REASONS = [
  "Geen bloemenveld zichtbaar",
  "Slechte kwaliteit",
  "Verkeerde locatie",
  "Ongepaste inhoud",
  "Herkenbare mensen (privacy)",
  "Auteursrecht",
];

// Redenen uit report_location_photo (migratie 20261205000011)
const REPORT_REASON_LABELS: Record<string, string> = {
  inappropriate: "ongepast",
  privacy:       "herkenbare mensen",
  copyright:     "auteursrecht",
  wrong_place:   "verkeerde plek",
};

function PhotosSection({ toast }: { toast: (msg: string, type?: "ok" | "err") => void }) {
  const [activeStatus, setActiveStatus] = useState<AdminPhotoTab>("pending");
  const [photos, setPhotos] = useState<(LocationPhoto & { locations?: { title: string } })[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [reportedCount, setReportedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [rejectReason, setRejectReason] = useState(REJECTION_REASONS[0]);
  const [showRejectDropdown, setShowRejectDropdown] = useState<string | null>(null);
  const [isPending, startT] = useTransition();

  const load = useCallback(() => {
    startT(async () => {
      setLoading(true);
      try {
        await adminEnsurePhotoBucket();
        const [data, count, reported] = await Promise.all([
          adminGetPhotos(activeStatus),
          adminGetPendingCount(),
          adminGetReportedCount(),
        ]);
        setPhotos(data as typeof photos);
        setPendingCount(count);
        setReportedCount(reported);
        setActivePhotoIdx(0);
      } finally {
        setLoading(false);
      }
    });
  }, [activeStatus]);

  useEffect(() => { load(); }, [load]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") setActivePhotoIdx((i) => Math.min(i + 1, photos.length - 1));
      if (e.key === "ArrowLeft"  || e.key === "ArrowUp")   setActivePhotoIdx((i) => Math.max(i - 1, 0));
      if (e.key === "a" || e.key === "A") {
        const photo = photos[activePhotoIdx];
        if (photo && activeStatus === "pending") handleApprove(photo.id);
      }
      if (e.key === "r" || e.key === "R") {
        const photo = photos[activePhotoIdx];
        if (photo && activeStatus === "pending") setShowRejectDropdown(photo.id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos, activePhotoIdx, activeStatus]);

  async function handleApprove(id: string) {
    try {
      await adminApprovePhoto(id);
      setPhotos((p) => p.filter((ph) => ph.id !== id));
      setPendingCount((c) => Math.max(0, c - 1));
      toast("Foto goedgekeurd");
    } catch {
      toast("Fout bij goedkeuren", "err");
    }
  }

  async function handleDismissReport(id: string) {
    try {
      await adminDismissReport(id);
      setPhotos((p) => p.filter((ph) => ph.id !== id));
      setReportedCount((c) => Math.max(0, c - 1));
      toast("Melding afgewezen, foto weer zichtbaar");
    } catch {
      toast("Fout bij terugzetten", "err");
    }
  }

  async function handleReject(id: string) {
    try {
      await adminRejectPhoto(id, rejectReason);
      setPhotos((p) => p.filter((ph) => ph.id !== id));
      if (activeStatus === "reported") setReportedCount((c) => Math.max(0, c - 1));
      else setPendingCount((c) => Math.max(0, c - 1));
      setShowRejectDropdown(null);
      toast("Foto afgewezen");
    } catch {
      toast("Fout bij afwijzen", "err");
    }
  }

  const statusTabs: { id: AdminPhotoTab; label: string }[] = [
    { id: "pending",  label: "Wachtend"    },
    { id: "reported", label: "Gemeld"      },
    { id: "approved", label: "Goedgekeurd" },
    { id: "rejected", label: "Afgewezen"   },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-gray-900">Foto moderatie</h2>
        <button onClick={load} disabled={isPending} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 font-semibold transition-colors">
          <RefreshCw size={13} className={isPending ? "animate-spin" : ""} /> Vernieuwen
        </button>
      </div>

      {/* Keyboard hint */}
      <p className="text-xs text-gray-400 bg-gray-50 px-3 py-2 rounded-xl">
        Sneltoetsen: <kbd className="bg-white border border-gray-200 px-1 rounded text-xs">A</kbd> Goedkeuren ·{" "}
        <kbd className="bg-white border border-gray-200 px-1 rounded text-xs">R</kbd> Afwijzen ·{" "}
        <kbd className="bg-white border border-gray-200 px-1 rounded text-xs">←→</kbd> Navigeren
      </p>

      {/* Status tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-2xl p-1">
        {statusTabs.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveStatus(s.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-bold rounded-xl transition-colors
              ${activeStatus === s.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
          >
            {s.label}
            {(s.id === "pending" ? pendingCount : s.id === "reported" ? reportedCount : 0) > 0 && (
              <span className="bg-tulip-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {s.id === "pending" ? pendingCount : reportedCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 size={28} className="text-tulip-400 animate-spin" /></div>
      ) : photos.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <Inbox size={36} className="mx-auto mb-3 text-gray-300" />
          <p className="text-sm font-medium">Geen foto&apos;s met status &ldquo;{activeStatus}&rdquo;</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {photos.map((photo, idx) => {
            const isActive = idx === activePhotoIdx;
            const locTitle = (photo as { locations?: { title: string } }).locations?.title ?? "–";
            return (
              <div
                key={photo.id}
                onClick={() => setActivePhotoIdx(idx)}
                className={`relative rounded-2xl overflow-hidden border-2 cursor-pointer transition-all
                  ${isActive ? "border-tulip-500 shadow-lg scale-[1.02]" : "border-transparent hover:border-gray-200"}`}
              >
                {/* Thumbnail */}
                {photo.public_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.public_url}
                    alt={photo.caption ?? "Bezoekersfoto"}
                    className="w-full aspect-[4/3] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-gray-100 flex items-center justify-center text-gray-300 text-sm">
                    Geen afbeelding
                  </div>
                )}

                {/* Info overlay */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2.5">
                  <p className="text-white text-xs font-bold truncate">{locTitle}</p>
                  <p className="text-white/70 text-[10px]">
                    {new Date(photo.uploaded_at).toLocaleDateString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                  {photo.caption && (
                    <p className="text-white/80 text-[10px] italic truncate mt-0.5">&ldquo;{photo.caption}&rdquo;</p>
                  )}
                  {photo.bloom_confirmed && (
                    <span className="inline-block bg-tulip-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-1">
                      Bloei bevestigd
                    </span>
                  )}
                  {photo.is_reported && (
                    <span className="inline-block bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-1 ml-1">
                      Gemeld: {REPORT_REASON_LABELS[photo.report_reason ?? ""] ?? photo.report_reason}
                    </span>
                  )}
                </div>

                {/* Gemeld: melding afwijzen (foto weer zichtbaar) of foto afwijzen */}
                {activeStatus === "reported" && isActive && (
                  <div className="absolute top-2 right-2 flex gap-1.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDismissReport(photo.id); }}
                      aria-label="Melding afwijzen, foto terugzetten"
                      title="Melding afwijzen, foto terugzetten"
                      className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center shadow hover:bg-green-600 transition-colors"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setShowRejectDropdown(photo.id); }}
                      aria-label="Foto afwijzen"
                      title="Foto afwijzen"
                      className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Action buttons (only on pending + active) */}
                {activeStatus === "pending" && isActive && (
                  <div className="absolute top-2 right-2 flex gap-1.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleApprove(photo.id); }}
                      aria-label="Goedkeuren"
                      title="Goedkeuren (A)"
                      className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center shadow hover:bg-green-600 transition-colors"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setShowRejectDropdown(photo.id); }}
                      aria-label="Afwijzen"
                      title="Afwijzen (R)"
                      className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Reject modal */}
      {showRejectDropdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl p-5 w-80 shadow-xl space-y-4">
            <h3 className="font-extrabold text-gray-900">Reden voor afwijzing</h3>
            <select
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className={inputCls}
            >
              {REJECTION_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <div className="flex gap-2">
              <button
                onClick={() => handleReject(showRejectDropdown)}
                className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 text-sm transition-colors"
              >
                Afwijzen
              </button>
              <button
                onClick={() => setShowRejectDropdown(null)}
                className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 text-sm transition-colors"
              >
                Annuleren
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Analytics section ────────────────────────────────────────────────────────

const STAT_CARDS: { key: keyof AdminStats["counts"]; label: string; color: string }[] = [
  { key: "location_detail",   label: "Locatie bekeken",     color: "text-blue-600"   },
  { key: "swipe_right",       label: "Swipe rechts",        color: "text-green-600"  },
  { key: "save",              label: "Opgeslagen",          color: "text-amber-600"  },
  { key: "share",             label: "Gedeeld",             color: "text-purple-600" },
  { key: "photo_upload",      label: "Foto-uploads",        color: "text-tulip-500"   },
  { key: "nav_start",         label: "Navigatie gestart",   color: "text-gray-800"   },
  { key: "nav_finish",        label: "Navigatie afgerond",  color: "text-gray-800"   },
  { key: "website_click",     label: "Website geopend",     color: "text-gray-800"   },
  { key: "bike_rental_click", label: "Fietsverhuur getikt", color: "text-gray-800"   },
];

function AnalyticsSection({ toast }: { toast: (msg: string, type?: "ok" | "err") => void }) {
  const [stats, setStats]   = useState<AdminStats | null>(null);
  const [loading, setLoad]  = useState(true);

  const load = useCallback(async () => {
    setLoad(true);
    try {
      setStats(await adminGetStats());
    } catch (e) {
      toast(e instanceof Error ? e.message : "Statistieken laden mislukt", "err");
    } finally {
      setLoad(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-gray-300" /></div>;
  if (!stats)  return <p className="text-center text-gray-400 py-16">Geen statistieken beschikbaar.</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 mb-1">Statistieken</h2>
          <p className="text-xs text-gray-400">
            Laatste 30 dagen · {stats.total.toLocaleString("nl")} events · anoniem, geen persoonsgegevens
          </p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 font-semibold">
          <RefreshCw size={13} /> Vernieuwen
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {STAT_CARDS.map((c) => (
          <div key={c.key} className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className={`text-2xl font-extrabold ${c.color}`}>{stats.counts[c.key].toLocaleString("nl")}</p>
            <p className="text-xs text-gray-500 mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-sm font-extrabold text-gray-700 mb-3">Meest bekeken locaties (30 dagen)</h3>
        {stats.topLocations.length === 0 ? (
          <p className="text-sm text-gray-400">Nog geen locaties bekeken in deze periode.</p>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-50">
            {stats.topLocations.map((loc, i) => (
              <div key={loc.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-bold text-gray-300 w-5">{i + 1}</span>
                  <span className="text-sm font-medium text-gray-800 truncate">{loc.title}</span>
                </div>
                <span className="text-sm font-bold text-gray-800">{loc.count}×</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main dashboard ───────────────────────────────────────────────────────────

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "locations", label: "Locaties",     icon: MapPin    },
  { id: "routes",    label: "Routes",       icon: Map       },
  { id: "home",      label: "Home",         icon: Star      },
  { id: "bloom",     label: "Bloei",        icon: Flower2   },
  { id: "photos",    label: "Foto's",       icon: Camera    },
  { id: "images",    label: "Afbeeldingen", icon: Images    },
  { id: "partners",  label: "Partners",     icon: Handshake },
  { id: "packages",  label: "Pakketten",    icon: BadgeEuro },
  { id: "analytics", label: "Stats",        icon: BarChart3 },
];

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [tab, setTab]       = useState<Tab>("locations");
  const [toastMsg, setToastMsg] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  // Sessie zit in een httpOnly-cookie; vraag de server of die nog geldig is
  useEffect(() => {
    adminCheckSession().then((ok) => { setAuthed(ok); setChecking(false); });
  }, []);

  function showToast(msg: string, type: "ok" | "err" = "ok") {
    setToastMsg({ msg, type });
    setTimeout(() => setToastMsg(null), 2500);
  }

  if (checking) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><Loader2 size={24} className="text-gray-300 animate-spin" /></div>;
  }
  if (!authed) return <LoginGate />;

  return (
    <div className="min-h-screen bg-gray-50">
      {toastMsg && <Toast msg={toastMsg.msg} type={toastMsg.type} />}

      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative h-[34px] w-[110px]">
              <Image src="/logo.png" alt="TulipDay" width={200} height={134}
                     className="pointer-events-none absolute left-[-41px] top-[-47px] w-[200px] max-w-none h-auto" />
            </div>
            <span className="font-extrabold text-gray-900 text-base">Admin</span>
          </div>
          <button
            onClick={async () => { await adminLogout(); setAuthed(false); }}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 font-semibold transition-colors"
          >
            <LogOut size={14} /> Uitloggen
          </button>
        </div>

        {/* Tabs */}
        <div className="max-w-5xl mx-auto px-3 flex gap-0 border-t border-gray-100 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-shrink-0 items-center gap-1.5 px-3 sm:px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-colors
                ${tab === t.id
                  ? "border-tulip-500 text-tulip-500"
                  : "border-transparent text-gray-400 hover:text-gray-700"
                }`}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-5 py-6">
        {tab === "locations" && <LocationsSection toast={showToast} />}
        {tab === "routes"    && <RoutesSection    toast={showToast} />}
        {tab === "home"      && <HomeSection      toast={showToast} />}
        {tab === "bloom"     && <BloomSection     toast={showToast} />}
        {tab === "photos"    && <PhotosSection    toast={showToast} />}
        {tab === "images"    && <ImagesSection    toast={showToast} />}
        {tab === "partners"  && <PartnersSection  toast={showToast} />}
        {tab === "packages"  && <PartnerPackagesSection toast={showToast} />}
        {tab === "analytics" && <AnalyticsSection toast={showToast} />}
      </div>
    </div>
  );
}
