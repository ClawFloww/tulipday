-- corso_photos: geen directe INSERT meer met de anon-key.
--
-- De policy "corso_insert" (WITH CHECK true) liet iedereen een foto invoegen
-- met elke status, ook 'approved' (moderatie omzeilen) en met zelfgekozen
-- likes. Uploads uit de app lopen via /api/corso/photos, die met de service
-- role invoegt en altijd status 'pending' zet; die heeft deze policy niet nodig.

drop policy if exists "corso_insert" on corso_photos;
