// Script: zet foto's van de Bloemencorso 2023 (Wikimedia Commons) in Supabase Storage.
// Gebruik: node scripts/import-corso-photos.mjs [--live]
//
// Downloadt de 1920px-versie van elke foto en uploadt die naar
// location-images/commons/<naam>.jpg. Zonder --live alleen een proefrun (niets geüpload).
// De naamsvermelding staat in lib/corsoArchive.ts.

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

// Gecontroleerd 2026-12-11: praalwagens op de expo in Haarlem, Bloemencorso Bollenstreek 2023
// (Category:Bloemencorso_Bollenstreek_2023, fotograaf Sneeuwvlakte, CC BY-SA 4.0).
const PHOTOS = {
  "corso-2023-1": "4/4a/Expo_Bloemencorso_Bollenstreek_%282023%29-1.jpg/1920px-Expo_Bloemencorso_Bollenstreek_%282023%29-1.jpg",
  "corso-2023-2": "e/e3/Expo_Bloemencorso_Bollenstreek_%282023%29-2.jpg/1920px-Expo_Bloemencorso_Bollenstreek_%282023%29-2.jpg",
  "corso-2023-3": "c/ce/Expo_Bloemencorso_Bollenstreek_%282023%29-3.jpg/1920px-Expo_Bloemencorso_Bollenstreek_%282023%29-3.jpg",
  "corso-2023-4": "5/58/Expo_Bloemencorso_Bollenstreek_%282023%29-4.jpg/1920px-Expo_Bloemencorso_Bollenstreek_%282023%29-4.jpg",
  "corso-2023-5": "3/37/Expo_Bloemencorso_Bollenstreek_%282023%29-5.jpg/1920px-Expo_Bloemencorso_Bollenstreek_%282023%29-5.jpg",
  "corso-2023-6": "4/42/Expo_Bloemencorso_Bollenstreek_%282023%29.jpg/1920px-Expo_Bloemencorso_Bollenstreek_%282023%29.jpg",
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
