// Script: zet echte foto's van historische plekken (Wikimedia Commons) in Supabase Storage.
// Gebruik: node scripts/import-commons-photos.mjs [--live]
//
// Downloadt per plek de 1920px-versie van de gekozen Commons-foto en uploadt die naar
// location-images/commons/<slug>.jpg. Zonder --live alleen een proefrun (niets geüpload).
// Daarna migratie 20261210000001_foto_historische_plekken.sql draaien: die koppelt de
// foto's met naamsvermelding (fotograaf, licentie, link naar de bestandspagina).

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envFile = fs.readFileSync(resolve(__dirname, "../.env.local"), "utf8");
function getEnv(key) {
  const m = envFile.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`Ontbrekende env var: ${key}`);
  return m[1].trim();
}

const BUCKET = "location-images";
const LIVE   = process.argv.includes("--live");
const THUMB  = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";

// Gecontroleerd 2026-12-10: elke foto toont de plek zelf.
const PHOTOS = {
  "museum-de-zwarte-tulp":                    "3/3a/Museum_De_Zwarte_Tulp_-_Lisse.jpg/1920px-Museum_De_Zwarte_Tulp_-_Lisse.jpg",
  "achterweg-lisse":                          "c/cf/Achterweg_8_-_Lisse_%282025%29.jpg/1920px-Achterweg_8_-_Lisse_%282025%29.jpg",
  "huys-dever":                               "f/f9/T%27_Huys_Dever.JPG/1920px-T%27_Huys_Dever.JPG",
  "bollenschuur-zuider-leidsevaart-hillegom": "8/83/Bollenschuur_Ruigrok_-_Hillegom.JPG/1920px-Bollenschuur_Ruigrok_-_Hillegom.JPG",
  "station-voorhout-oude-lijn":               "0/03/Station_Voorhout_%282023%29-17.jpg/1920px-Station_Voorhout_%282023%29-17.jpg",
  "hortus-botanicus-leiden":                  "1/1f/Hortus_botanicus_Leiden.jpg/1920px-Hortus_botanicus_Leiden.jpg",
  "gemaal-de-cruquius":                       "f/fd/Pumping_engine_Cruquius.jpg/1920px-Pumping_engine_Cruquius.jpg",
  "hortus-bulborum":                          "2/2b/Hortus_Bulborum_2014-04-24-05.jpg/1920px-Hortus_Bulborum_2014-04-24-05.jpg",
  "historische-tuin-aalsmeer":                "6/6d/Overzicht_historische_tuin_met_molen_op_de_achtergrond_-_Aalsmeer_-_20404545_-_RCE.jpg/1920px-Overzicht_historische_tuin_met_molen_op_de_achtergrond_-_Aalsmeer_-_20404545_-_RCE.jpg",
  "frans-hals-museum":                        "1/1a/Oudemannenhuis_toegangspoort_%28Haarlem%29.JPG/1920px-Oudemannenhuis_toegangspoort_%28Haarlem%29.JPG",
};

const sb = createClient(getEnv("NEXT_PUBLIC_SUPABASE_URL"), getEnv("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

let failed = 0;
for (const [slug, path] of Object.entries(PHOTOS)) {
  try {
    // Wikimedia vraagt een herkenbare User-Agent
    const res = await fetch(THUMB + path, { headers: { "User-Agent": "TulipDay-photo-import/1.0" } });
    if (!res.ok) throw new Error(`download ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!LIVE) {
      console.log(`proef  ${slug}: ${Math.round(bytes.length / 1024)} kB`);
    } else {
      const { error } = await sb.storage.from(BUCKET).upload(`commons/${slug}.jpg`, bytes, {
        contentType: "image/jpeg",
        upsert: true,
      });
      if (error) throw new Error(`upload: ${error.message}`);
      console.log(`klaar  ${slug}: ${Math.round(bytes.length / 1024)} kB`);
    }
  } catch (e) {
    failed++;
    console.error(`FOUT   ${slug}: ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 500));
}

console.log(failed ? `\n${failed} mislukt.` : LIVE ? "\nAlle foto's geüpload." : "\nProefrun ok. Draai opnieuw met --live.");
process.exit(failed ? 1 : 0);
