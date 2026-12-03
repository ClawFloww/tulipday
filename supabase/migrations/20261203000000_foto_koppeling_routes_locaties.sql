-- Koppelt eigen fotos (Storage: location-images) aan routes en locaties zonder afbeelding.
-- Alleen rijen die nog leeg zijn worden gevuld; bestaande afbeeldingen blijven ongewijzigd.

UPDATE routes AS t SET cover_image_url = v.url
FROM (VALUES
  ('beach-oosterduinse-meer', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/beach-oosterduinse-meer.jpg'),  -- fiets in het gras aan een meerstrand; de Oosterduinse Meer is een plas met strand
  ('bollenvelden-hillegom-keukenhof', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/bollenvelden-hillegom-keukenhof.jpg'),  -- tulpenveld in bloei
  ('cycling-in-zandvoort', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/cycling-in-zandvoort.jpg'),  -- strand met helmduin; 92% van de route ligt aan de kust
  ('de-fun-fiets-route', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/de-fun-fiets-route.jpg'),  -- gezin met kinderkar (kindertocht), maar in de stad en zonder bollen
  ('de-valk-molen-route', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/de-valk-molen-route.jpg'),  -- molen aan een vaart in de polder
  ('duin-bos-tulpen-rit', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/duin-bos-tulpen-rit.jpg'),  -- fietsers in een dennenbos (duinbos); geen tulpen
  ('duindamseslag-de-blink', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/duindamseslag-de-blink.jpg'),  -- kustgrasland met fietsers en zee aan de horizon
  ('duinen-duindamseslag-hillegom', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/duinen-duindamseslag-hillegom.jpg'),  -- fiets op zandpad tussen hoog gras; duinsfeer
  ('e-step-tour-2-uur', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/e-step-tour-2-uur.jpg'),  -- e-step op de boulevard bij het strand; route langs bollen en duinen (63% bij de kust)
  ('dahlia-tour-e-step', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/dahlia-tour-e-step.jpg'),  -- laat de steps zien, aan zee; route gaat langs dahlia's in het binnenland
  ('fietsen-langs-de-kagerplassen', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/fietsen-langs-de-kagerplassen.jpg'),  -- fietsers langs het water in de polder
  ('fietsen-langs-kastelen-en-buitenplaatsen', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/fietsen-langs-kastelen-en-buitenplaatsen.jpg'),  -- fiets in een park bij een villa (buitenplaats)
  ('huis-te-manpad-oude-beek', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/huis-te-manpad-oude-beek.jpg'),  -- bomenlaan (landgoed en bos)
  ('huis-te-vogelenzang-estate', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/huis-te-vogelenzang-estate.jpg'),  -- brede landgoedlaan met fietsers
  ('keukenhof-bollenvelden-lisse', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/keukenhof-bollenvelden-lisse.jpg'),  -- Keukenhof met rode tulpen
  ('keukenhof-st-agatha-lisse', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/keukenhof-st-agatha-lisse.jpg'),  -- kerktoren met fietser (St. Agatha is een kerk); geen bollen
  ('lentefietstocht', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/lentefietstocht.jpg'),  -- fiets onder een boom met narcissen erachter (voorjaar)
  ('max-liebermann-fietsroute', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/max-liebermann-fietsroute.jpg'),  -- schilderachtig licht, fiets in een park bij het water (kunstroute)
  ('molen-en-pontjes-route-kagerplassen', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/molen-en-pontjes-route-kagerplassen.jpg'),  -- molens langs het water; herkenbaar als Kinderdijk
  ('molen-keukenhof-bollenvelden', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/molen-keukenhof-bollenvelden.jpg'),  -- molens met fietser; herkenbaar als Zaanse Schans, geen bollen
  ('noordwijk-beach-mooie-huizen', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/noordwijk-beach-mooie-huizen.jpg'),  -- fietsen bij een mooie voordeur ("mooie huizen"); geen strand
  ('noordwijk-dune-trail', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/noordwijk-dune-trail.jpg'),  -- fiets in hoog gras bij zonsondergang; duin niet duidelijk te zien
  ('noordzee-kustroute-dune-trail', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/noordzee-kustroute-dune-trail.jpg'),  -- duinlandschap met de zee; 100% van de route ligt aan de kust
  ('ride-to-keukenhof', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/ride-to-keukenhof.jpg'),  -- fietsen tussen bloemen; geen veld
  ('rondje-door-de-streek', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/rondje-door-de-streek.jpg'),  -- fietspad door de polder; geen bollen
  ('route-naar-circuit-zandvoort', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/route-naar-circuit-zandvoort.jpg'),  -- duinen met een weg erdoor; route loopt door de duinen langs de kust
  ('terrasjes-tour', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/terrasjes-tour.jpg'),  -- dorp aan het water met fietsen (terrasjessfeer)
  ('witte-kerk-sint-bavo', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/witte-kerk-sint-bavo.jpg'),  -- kerk; de route verbindt twee kerken
  ('atlantikwall-route', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/atlantikwall-route.jpg'),  -- zandpad met hek door het duin
  ('boswandeling-nieuw-leeuwenhorst', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/boswandeling-nieuw-leeuwenhorst.jpg'),  -- bos
  ('heilzaam-noordwijk-route', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/heilzaam-noordwijk-route.jpg'),  -- wandelaar in de duinen bij zonsondergang
  ('landgoederenroute', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/landgoederenroute.jpg'),  -- pad langs bos en grasland; geen buitenplaats te zien
  ('langeveld-route-staatsbosbeheer', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/langeveld-route-staatsbosbeheer.jpg'),  -- open duin met pad
  ('ontdek-omgeving-zeedorp-noordwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/ontdek-omgeving-zeedorp-noordwijk.jpg'),  -- vuurtorenpaaltje aan een duinpad met zee (Noordwijk heeft een vuurtoren)
  ('piet-floris-route-hollands-duin', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/piet-floris-route-hollands-duin.jpg'),  -- dennen op het duin (bos en duin)
  ('wandeling-langs-velden-duinen-strand', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/wandeling-langs-velden-duinen-strand.jpg'),  -- strandwandeling; de pier van Scheveningen is herkenbaar
  ('mountainbike-route-noordwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/mountainbike-route-noordwijk.jpg'),  -- singletrack door het bos
  ('mtb-duindamseslag-dunes', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/routes/mtb-duindamseslag-dunes.jpg')  -- MTB in een dennenbos; geen zand of duin
) AS v(slug, url)
WHERE t.slug = v.slug AND t.is_active = true AND (t.cover_image_url IS NULL OR t.cover_image_url = '');

UPDATE locations AS t SET image_url = v.url
FROM (VALUES
  ('oude-herenweg-bollenvelden', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/oude-herenweg-bollenvelden.jpg'),  -- vrouw poseert in een paars tulpenveld; past bij een fotoplek met tulpen
  ('bar-restaurant-het-alternatief', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/bar-restaurant-het-alternatief.jpg'),  -- tafel vol kleine gerechten, past bij de tapasplank
  ('branding-beach-club', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/branding-beach-club.jpg'),  -- burger met meeuw op het strand (strandvibe)
  ('brasserie-cafetaria-family-lisse', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/brasserie-cafetaria-family-lisse.jpg'),  -- friet; eenvoudig en gezinsvriendelijk
  ('brasserie-hemels', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/brasserie-hemels.jpg'),  -- gefrituurde kip (fried chicken)
  ('brasserie-jill-s', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/brasserie-jill-s.jpg'),  -- burger met friet; grillgerecht, maar geen spareribs
  ('cafetaria-de-zilk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/cafetaria-de-zilk.jpg'),  -- verse friet
  ('de-bollenstreek-lunch-more', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/de-bollenstreek-lunch-more.jpg'),  -- grote, verzorgde lunchschotel
  ('eetcafe-zomerzorg', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/eetcafe-zomerzorg.jpg'),  -- tafel op een terras (eetcafésfeer)
  ('enjoy-sassenheim', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/enjoy-sassenheim.jpg'),  -- gedekte tafels (kwaliteitsrestaurant)
  ('funky-moose-restaurant', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/funky-moose-restaurant.jpg'),  -- verzorgd geplateerd vleesgerecht (mooie presentatie)
  ('het-alternatief-eten-drinken', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/het-alternatief-eten-drinken.jpg'),  -- chique gedekte tafel (vijfsterrenservice)
  ('fietsenverhuur-noordwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/fietsenverhuur-noordwijk.jpg'),  -- rij huurfietsen
  ('hulsebosch-fietsverhuur', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/hulsebosch-fietsverhuur.jpg'),  -- fietsen in het groen
  ('lemonbike-hillegom', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/lemonbike-hillegom.jpg'),  -- rij fietsen
  ('lemonbike-lisse', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/lemonbike-lisse.jpg'),  -- rij identieke huurfietsen
  ('lemonbike-noordwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/lemonbike-noordwijk.jpg'),  -- groene fietsen aan zee (Noordwijk aan Zee)
  ('profile-paul-katwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/profile-paul-katwijk.jpg'),  -- fietsen aan het water (kust)
  ('profile-paul-noordwijkerhout', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/profile-paul-noordwijkerhout.jpg'),  -- close-up van een zadel
  ('rent-a-bike-van-dam-noordwijkerhout', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/rent-a-bike-van-dam-noordwijkerhout.jpg')  -- veel huurfietsen bij een houten pand
) AS v(slug, url)
WHERE t.slug = v.slug AND t.is_active = true AND (t.image_url IS NULL OR t.image_url = '');
