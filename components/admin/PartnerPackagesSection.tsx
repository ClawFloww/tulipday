"use client";

// Partnerpakketten per seizoen in het admin-paneel. Per partner kies je
// tier, founding en korting; lijstprijs en bedrag worden berekend. "Betaald"
// zet paid_at; alleen betaalde pakketten binnen de looptijd verschijnen in de
// app (view partner_listings).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Trash2 } from "lucide-react";

import {
  adminDeletePackage,
  adminGetPackages,
  adminSavePackage,
  adminSetPackagePaid,
} from "@/app/admin/package-actions";
import { formatPriceEur } from "@/lib/premium";
import {
  PACKAGE_PRICE_CENTS,
  PACKAGE_TIERS,
  amountCents,
  foundingDiscount,
  packageStatus,
  type PackageStatus,
  type PackageTier,
} from "@/lib/partnerPackages";
import type { AdminPackage, AdminPackageData } from "@/lib/partner/types";

type Toast = (msg: string, type?: "ok" | "err") => void;

const TIER_LABEL: Record<PackageTier, string> = { basis: "Basis", plus: "Plus", premium: "Premium" };

const STATUS: Record<PackageStatus, { label: string; color: string }> = {
  active:   { label: "Actief",            color: "bg-green-50 text-green-700 border-green-200" },
  unpaid:   { label: "Wacht op betaling", color: "bg-amber-50 text-amber-700 border-amber-200" },
  upcoming: { label: "Betaald, start later", color: "bg-blue-50 text-blue-700 border-blue-200" },
  expired:  { label: "Verlopen",          color: "bg-gray-100 text-gray-500 border-gray-200" },
};

const eur = (cents: number) => formatPriceEur(cents / 100);

const input =
  "w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-tulip-300";
const label = "block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1";

export function PartnerPackagesSection({ toast }: { toast: Toast }) {
  const [data, setData]       = useState<AdminPackageData | null>(null);
  const [seasonId, setSeason] = useState<string | undefined>(undefined);

  // toast is per render een nieuwe functie; niet opnieuw laden als die wisselt
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const load = useCallback(() => {
    adminGetPackages(seasonId)
      .then(setData)
      .catch((e: Error) => toastRef.current(e.message, "err"));
  }, [seasonId]);

  useEffect(() => { load(); }, [load]);

  const season = data?.seasons.find((s) => s.id === data.seasonId) ?? null;
  const byPartner = useMemo(
    () => new Map((data?.packages ?? []).map((p) => [p.partner_id, p])),
    [data],
  );
  const totals = useMemo(() => {
    const pkgs = data?.packages ?? [];
    return {
      paid: pkgs.filter((p) => p.paid_at).reduce((n, p) => n + p.amount_cents, 0),
      open: pkgs.filter((p) => !p.paid_at).reduce((n, p) => n + p.amount_cents, 0),
    };
  }, [data]);

  if (!data) {
    return <div className="flex justify-center py-12"><Loader2 size={22} className="text-gray-300 animate-spin" /></div>;
  }
  if (!season) {
    return <p className="text-sm text-gray-500">Er is nog geen seizoen. Voeg eerst een rij toe aan de tabel seasons.</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">Partnerpakketten</h2>
          <p className="text-xs text-gray-400">
            Basis {eur(PACKAGE_PRICE_CENTS.basis)} · Plus {eur(PACKAGE_PRICE_CENTS.plus)} · Premium {eur(PACKAGE_PRICE_CENTS.premium)} per seizoen.
            Alleen betaalde pakketten binnen de looptijd zijn zichtbaar in de app.
          </p>
        </div>
        <select
          value={data.seasonId ?? ""}
          onChange={(e) => setSeason(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white text-gray-900"
          aria-label="Seizoen"
        >
          {data.seasons.map((s) => (
            <option key={s.id} value={s.id}>Seizoen {s.year}{s.is_active ? " (actief)" : ""}</option>
          ))}
        </select>
      </div>

      {data.partners.length === 0 ? (
        <p className="text-sm text-gray-500">Nog geen partners. Maak ze aan op het tabblad Partners.</p>
      ) : (
        <div className="space-y-3">
          {data.partners.map((partner) => (
            <PackageRow
              key={`${partner.id}-${season.id}`}
              partner={partner}
              season={season}
              pkg={byPartner.get(partner.id) ?? null}
              onChanged={load}
              toast={toast}
            />
          ))}
        </div>
      )}

      <div className="mt-5 flex gap-6 text-sm">
        <p><span className="text-gray-400">Betaald:</span> <strong className="text-gray-900">{eur(totals.paid)}</strong></p>
        <p><span className="text-gray-400">Openstaand:</span> <strong className="text-gray-900">{eur(totals.open)}</strong></p>
      </div>
    </div>
  );
}

function PackageRow({
  partner,
  season,
  pkg,
  onChanged,
  toast,
}: {
  partner:   AdminPackageData["partners"][number];
  season:    AdminPackageData["seasons"][number];
  pkg:       AdminPackage | null;
  onChanged: () => void;
  toast:     Toast;
}) {
  const [tier, setTier]           = useState<PackageTier | "">(pkg?.tier ?? "");
  const [founding, setFounding]   = useState(pkg?.is_founding ?? false);
  const [discount, setDiscount]   = useState(pkg?.discount_percent ?? 0);
  const [startsAt, setStartsAt]   = useState(pkg?.starts_at ?? season.starts_at);
  const [endsAt, setEndsAt]       = useState(pkg?.ends_at ?? season.ends_at);
  const [invoice, setInvoice]     = useState(pkg?.invoice_ref ?? "");
  const [busy, setBusy]           = useState(false);

  const list   = tier ? PACKAGE_PRICE_CENTS[tier] : 0;
  const amount = amountCents(list, discount);
  const status = pkg ? STATUS[packageStatus(pkg)] : null;
  const dirty  = !pkg
    || pkg.tier !== tier || pkg.is_founding !== founding || pkg.discount_percent !== discount
    || pkg.starts_at !== startsAt || pkg.ends_at !== endsAt || (pkg.invoice_ref ?? "") !== invoice;

  function toggleFounding(on: boolean) {
    setFounding(on);
    setDiscount(on ? foundingDiscount(season.year) : 0);
  }

  async function run(fn: () => Promise<{ error?: string }>, ok: string) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (res.error) { toast(res.error, "err"); return; }
    toast(ok);
    onChanged();
  }

  function save() {
    if (!tier) return;
    void run(() => adminSavePackage({
      partnerId: partner.id, seasonId: season.id, tier, isFounding: founding,
      discountPercent: discount, startsAt, endsAt, invoiceRef: invoice,
    }), "Pakket opgeslagen");
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <p className="font-bold text-gray-900">{partner.name}</p>
        {!partner.active && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">Inactief</span>
        )}
        {status && (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${status.color}`}>{status.label}</span>
        )}
        {!pkg && <span className="text-xs text-gray-400">Geen pakket in {season.year}</span>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
        <div>
          <label className={label}>Pakket</label>
          <select value={tier} onChange={(e) => setTier(e.target.value as PackageTier | "")} className={input}>
            <option value="">—</option>
            {PACKAGE_TIERS.map((t) => <option key={t} value={t}>{TIER_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Korting %</label>
          <input
            type="number" min={0} max={100} value={discount}
            onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
            className={input}
          />
        </div>
        <div>
          <label className={label}>Van</label>
          <input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={input} />
        </div>
        <div>
          <label className={label}>Tot en met</label>
          <input type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className={input} />
        </div>
        <div>
          <label className={label}>Factuur</label>
          <input value={invoice} onChange={(e) => setInvoice(e.target.value)} placeholder="2027-001" className={input} />
        </div>
        <div>
          <label className={label}>Bedrag</label>
          <p className="py-2 text-sm text-gray-900">
            {tier ? (
              <>
                {discount > 0 && <span className="text-gray-400 line-through mr-1.5">{eur(list)}</span>}
                <strong>{eur(amount)}</strong>
              </>
            ) : "—"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-3">
        <label className="flex items-center gap-2 text-sm text-gray-700 mr-2">
          <input type="checkbox" checked={founding} onChange={(e) => toggleFounding(e.target.checked)} />
          Founding partner{foundingDiscount(season.year) > 0 ? ` (${foundingDiscount(season.year)}% in ${season.year})` : ""}
        </label>
        <button
          onClick={save}
          disabled={busy || !tier || !dirty}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tulip-500 text-white text-sm font-bold hover:bg-tulip-600 disabled:opacity-40 transition-colors"
        >
          {busy && <Loader2 size={13} className="animate-spin" />} Opslaan
        </button>
        {pkg && (
          <>
            <button
              onClick={() => run(() => adminSetPackagePaid(pkg.id, !pkg.paid_at), pkg.paid_at ? "Gemarkeerd als niet betaald" : "Gemarkeerd als betaald")}
              disabled={busy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
            >
              <Check size={14} /> {pkg.paid_at ? `Betaald op ${new Date(pkg.paid_at).toLocaleDateString("nl-NL")}` : "Markeer als betaald"}
            </button>
            <button
              onClick={() => { if (window.confirm(`Pakket van ${partner.name} verwijderen?`)) void run(() => adminDeletePackage(pkg.id), "Pakket verwijderd"); }}
              disabled={busy}
              aria-label="Pakket verwijderen"
              className="ml-auto p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 size={15} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
