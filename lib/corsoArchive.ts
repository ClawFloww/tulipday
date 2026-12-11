// Foto's van een eerdere Bloemencorso Bollenstreek, voor de sectie op de corsopagina.
// Bron: Wikimedia Commons, Category:Bloemencorso_Bollenstreek_2023 (CC BY-SA 4.0).
// De bestanden staan in Supabase Storage (scripts/import-corso-photos.mjs).

export const CORSO_ARCHIVE_YEAR = 2023;

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/location-images/commons/`;
const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const CREDIT  = "Sneeuwvlakte (CC BY-SA 4.0)";

export type CorsoArchivePhoto = { src: string; creditName: string; creditUrl: string };

const FILES: [storageName: string, commonsFile: string][] = [
  ["corso-2023-1", "Expo_Bloemencorso_Bollenstreek_(2023)-1.jpg"],
  ["corso-2023-2", "Expo_Bloemencorso_Bollenstreek_(2023)-2.jpg"],
  ["corso-2023-3", "Expo_Bloemencorso_Bollenstreek_(2023)-3.jpg"],
  ["corso-2023-4", "Expo_Bloemencorso_Bollenstreek_(2023)-4.jpg"],
  ["corso-2023-5", "Expo_Bloemencorso_Bollenstreek_(2023)-5.jpg"],
  ["corso-2023-6", "Expo_Bloemencorso_Bollenstreek_(2023).jpg"],
];

export const CORSO_ARCHIVE: CorsoArchivePhoto[] = FILES.map(([name, file]) => ({
  src:        `${STORAGE}${name}.jpg`,
  creditName: CREDIT,
  creditUrl:  `${COMMONS}${file}`,
}));
