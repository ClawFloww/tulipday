-- Filterlabels van routes aangevuld op basis van wat er langs de routelijn ligt
-- (bloemenvelden, fotoplekken, horeca, attracties) en afstandscategorie uit de
-- lengte per activiteit. Gegenereerd met scripts/tag-routes.ts.

-- noordwijk-dune-trail
UPDATE routes SET environment = ARRAY['Duinen']::text[], themes = ARRAY['Natuur', 'Fotogeniek', 'Cultuur', 'Historisch']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'noordwijk-dune-trail';

-- bloemenwandeling-lisse
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'bloemenwandeling-lisse';

-- cycling-in-zandvoort
UPDATE routes SET environment = ARRAY['Duinen', 'Strand']::text[], themes = ARRAY['Natuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'cycling-in-zandvoort';

-- duindamseslag-de-blink
UPDATE routes SET environment = ARRAY['Duinen', 'Strand']::text[], themes = ARRAY['Natuur', 'Fotogeniek', 'Cultuur', 'Historisch']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'duindamseslag-de-blink';

-- fietsen-langs-kastelen-en-buitenplaatsen
UPDATE routes SET environment = ARRAY['Bos', 'Polder']::text[], themes = ARRAY['Historisch', 'Cultuur', 'Culinair']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'fietsen-langs-kastelen-en-buitenplaatsen';

-- huis-te-vogelenzang-estate
UPDATE routes SET environment = ARRAY['Bos', 'Bloemenvelden']::text[], themes = ARRAY['Cultuur', 'Bloemen', 'Fotogeniek', 'Historisch']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'huis-te-vogelenzang-estate';

-- route-naar-circuit-zandvoort
UPDATE routes SET environment = ARRAY['Duinen', 'Strand']::text[], themes = ARRAY['Cultuur', 'Fotogeniek']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'route-naar-circuit-zandvoort';

-- fietsen-langs-de-kagerplassen
UPDATE routes SET environment = ARRAY['Polder']::text[], themes = ARRAY['Natuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'fietsen-langs-de-kagerplassen';

-- fietstocht-door-de-bollenstreek
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair', 'Cultuur']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'fietstocht-door-de-bollenstreek';

-- de-valk-molen-route
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Polder']::text[], themes = ARRAY['Cultuur', 'Bloemen']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'de-valk-molen-route';

-- tulperij-bollenvelden-lisse
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'tulperij-bollenvelden-lisse';

-- dahlia-tour-e-step
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair', 'Cultuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'dahlia-tour-e-step';

-- de-fun-fiets-route
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'de-fun-fiets-route';

-- familie-rondje-noordwijkerhout
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'familie-rondje-noordwijkerhout';

-- molen-keukenhof-bollenvelden
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Polder']::text[], themes = ARRAY['Bloemen', 'Cultuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'molen-keukenhof-bollenvelden';

-- keukenhof-bollenvelden-lisse
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair', 'Historisch']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'keukenhof-bollenvelden-lisse';

-- keukenhof-tulip-display-katwijk
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'keukenhof-tulip-display-katwijk';

-- lentefietstocht
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair', 'Cultuur', 'Historisch']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'lentefietstocht';

-- witte-kerk-sint-bavo
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Polder']::text[], themes = ARRAY['Cultuur', 'Historisch', 'Bloemen']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'witte-kerk-sint-bavo';

-- bloemenwandeling-noordwijkerhout
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'bloemenwandeling-noordwijkerhout';

-- bulb-region
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Cultuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'bulb-region';

-- enjoy-the-flowers
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair', 'Historisch']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'enjoy-the-flowers';

-- e-step-tour-2-uur
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'e-step-tour-2-uur';

-- flower-bulb-route-zandvoort
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Duinen']::text[], themes = ARRAY['Bloemen']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'flower-bulb-route-zandvoort';

-- max-liebermann-fietsroute
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Polder']::text[], themes = ARRAY['Cultuur', 'Historisch', 'Fotogeniek']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'max-liebermann-fietsroute';

-- wandeling-langs-velden-duinen-strand
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Duinen', 'Strand']::text[], themes = ARRAY['Bloemen', 'Culinair']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'wandeling-langs-velden-duinen-strand';

-- heilzaam-noordwijk-route
UPDATE routes SET environment = ARRAY['Duinen', 'Strand', 'Bloemenvelden']::text[], themes = ARRAY['Natuur', 'Bloemen']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'heilzaam-noordwijk-route';

-- mountainbike-route-noordwijk
UPDATE routes SET environment = ARRAY['Duinen', 'Bloemenvelden']::text[], themes = ARRAY['Natuur', 'Bloemen', 'Culinair']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'mountainbike-route-noordwijk';

-- ontdek-omgeving-zeedorp-noordwijk
UPDATE routes SET environment = ARRAY['Strand', 'Stad']::text[], themes = ARRAY['Historisch', 'Cultuur', 'Fotogeniek']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'ontdek-omgeving-zeedorp-noordwijk';

-- wandeling-bloemenfestival
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'wandeling-bloemenfestival';

-- bollenstreek-flower-route
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'bollenstreek-flower-route';

-- beach-oosterduinse-meer
UPDATE routes SET environment = ARRAY['Strand', 'Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'beach-oosterduinse-meer';

-- mtb-duindamseslag-dunes
UPDATE routes SET environment = ARRAY['Duinen']::text[], themes = ARRAY['Natuur']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'mtb-duindamseslag-dunes';

-- bollenvelden-hillegom-keukenhof
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'bollenvelden-hillegom-keukenhof';

-- duin-bos-tulpen-rit
UPDATE routes SET environment = ARRAY['Duinen', 'Bos', 'Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Natuur', 'Fotogeniek']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'duin-bos-tulpen-rit';

-- duin-en-bloemroute
UPDATE routes SET environment = ARRAY['Duinen', 'Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Natuur', 'Fotogeniek', 'Historisch']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'duin-en-bloemroute';

-- duinen-duindamseslag-hillegom
UPDATE routes SET environment = ARRAY['Duinen']::text[], themes = ARRAY['Natuur', 'Fotogeniek']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'duinen-duindamseslag-hillegom';

-- huis-te-manpad-oude-beek
UPDATE routes SET environment = ARRAY['Bos', 'Polder']::text[], themes = ARRAY['Cultuur', 'Historisch']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'huis-te-manpad-oude-beek';

-- fotografen-route-bollenstreek
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Fotogeniek', 'Bloemen']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'fotografen-route-bollenstreek';

-- terrasjes-tour
UPDATE routes SET environment = ARRAY['Bloemenvelden', 'Strand']::text[], themes = ARRAY['Culinair', 'Fotogeniek', 'Cultuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'terrasjes-tour';

-- keukenhof-st-agatha-lisse
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Cultuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'keukenhof-st-agatha-lisse';

-- noordwijk-beach-mooie-huizen
UPDATE routes SET environment = ARRAY['Strand', 'Duinen']::text[], themes = ARRAY['Fotogeniek']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'noordwijk-beach-mooie-huizen';

-- noordzee-kustroute-dune-trail
UPDATE routes SET environment = ARRAY['Duinen', 'Strand']::text[], themes = ARRAY['Natuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'noordzee-kustroute-dune-trail';

-- noordwijk-koningin-astrid-boulevard
UPDATE routes SET environment = ARRAY['Strand']::text[], themes = ARRAY['Cultuur', 'Fotogeniek', 'Culinair', 'Historisch']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'noordwijk-koningin-astrid-boulevard';

-- molen-en-pontjes-route-kagerplassen
UPDATE routes SET environment = ARRAY['Polder']::text[], themes = ARRAY['Cultuur', 'Natuur']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'molen-en-pontjes-route-kagerplassen';

-- ride-to-keukenhof
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Culinair']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'ride-to-keukenhof';

-- rondje-door-de-streek
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair', 'Cultuur', 'Historisch']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'rondje-door-de-streek';

-- pannenduin-extreme-duinenroute
UPDATE routes SET environment = ARRAY['Duinen']::text[], themes = ARRAY['Natuur', 'Fotogeniek', 'Cultuur', 'Historisch']::text[], distance_category = ARRAY['Lang', 'Meerdaagse route']::text[] WHERE slug = 'pannenduin-extreme-duinenroute';

-- space-bike-tour
UPDATE routes SET environment = ARRAY['Duinen', 'Stad']::text[], themes = ARRAY['Cultuur', 'Fotogeniek']::text[], distance_category = ARRAY['Kort']::text[] WHERE slug = 'space-bike-tour';

-- tulperij-tulip-display-leiden
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek']::text[], distance_category = ARRAY['Middellang']::text[] WHERE slug = 'tulperij-tulip-display-leiden';

-- tripje-rond-de-bollenstreek
UPDATE routes SET environment = ARRAY['Bloemenvelden']::text[], themes = ARRAY['Bloemen', 'Fotogeniek', 'Culinair', 'Cultuur', 'Historisch']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'tripje-rond-de-bollenstreek';

-- zuiderduinpad-cycle-path
UPDATE routes SET environment = ARRAY['Duinen', 'Strand']::text[], themes = ARRAY['Natuur', 'Cultuur']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'zuiderduinpad-cycle-path';

-- zandvoort-route
UPDATE routes SET environment = ARRAY['Duinen', 'Strand']::text[], themes = ARRAY['Cultuur', 'Fotogeniek']::text[], distance_category = ARRAY['Lang']::text[] WHERE slug = 'zandvoort-route';
