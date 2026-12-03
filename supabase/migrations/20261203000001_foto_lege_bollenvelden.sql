-- Vult de 12 lege bollenvelden met een algemene tulpenveldfoto (5 varianten, buren verschillen).
-- Het is geen foto van het veld zelf. Bestaande afbeeldingen blijven ongewijzigd.

UPDATE locations AS t SET image_url = v.url
FROM (VALUES
  ('beeklaan-hillegom-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/beeklaan-hillegom-1.jpg'),  -- variant A
  ('beeklaan-hillegom-2', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/beeklaan-hillegom-2.jpg'),  -- variant E
  ('zwarteweg-noordwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/zwarteweg-noordwijk.jpg'),  -- variant B
  ('achterweg-noordwijk-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/achterweg-noordwijk-1.jpg'),  -- variant F
  ('beeklaan-noordwijk-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/beeklaan-noordwijk-1.jpg'),  -- variant C
  ('beeklaan-noordwijk-2', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/beeklaan-noordwijk-2.jpg'),  -- variant E
  ('nieuwe-zeeweg-noordwijk', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/nieuwe-zeeweg-noordwijk.jpg'),  -- variant A
  ('northgodreef-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/northgodreef-1.jpg'),  -- variant F
  ('langervelderweg-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/langervelderweg-1.jpg'),  -- variant B
  ('kraaierslaan-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/kraaierslaan-1.jpg'),  -- variant E
  ('langervelderlaan-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/langervelderlaan-1.jpg'),  -- variant C
  ('boekhorsterweg-1', 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/locations/boekhorsterweg-1.jpg')  -- variant A
) AS v(slug, url)
WHERE t.slug = v.slug AND t.is_active = true AND t.category = 'flower_field'
  AND (t.image_url IS NULL OR t.image_url = '');
