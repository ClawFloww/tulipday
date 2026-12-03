-- Unsplash-foto's voor de 4 attracties zonder afbeelding (hotlink via images.unsplash.com, zoals de Unsplash API-richtlijnen vragen).
-- Geen van de foto's toont de attractie zelf. Fotograaf en bron per regel, voor naamsvermelding.
-- Bestaande afbeeldingen blijven ongewijzigd.

UPDATE locations AS t SET image_url = v.url
FROM (VALUES
  ('bloemencorso-bollenstreek', 'https://images.unsplash.com/photo-1787772710980-3b682b2ab4be?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHwyfHxmbG93ZXIlMjBwYXJhZGUlMjBuZXRoZXJsYW5kc3xlbnwwfDB8fHwxNzk2MzIzNjk0fDA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop'),  -- Teodora Vaklinska, https://unsplash.com/photos/dragon-sculpture-made-of-flowers-mS3pzWUlNQk (Sint Jansklooster, Netherlands)
  ('bloemenmozaieken-de-zilk', 'https://images.unsplash.com/photo-1787772711070-8d40fc8eba8d?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHw0fHxmbG93ZXIlMjBwYXJhZGUlMjBuZXRoZXJsYW5kc3xlbnwwfDB8fHwxNzk2MzIzNjk0fDA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop'),  -- Teodora Vaklinska, https://unsplash.com/photos/flower-mural-of-woman-in-profile-d5mcbTZHPwI (Sint Jansklooster, Netherlands)
  ('museum-de-zwarte-tulp', 'https://images.unsplash.com/photo-1651515943961-b4ed788adb8d?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHwyfHxibGFjayUyMHR1bGlwfGVufDB8MHx8fDE3OTYzMjM2OTd8MA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop'),  -- Job Vermeulen, https://unsplash.com/photos/a-close-up-of-a-flower-_9wKJZPpSDI (Keukenhof, Lisse)
  ('voorhout-bloemendorp', 'https://images.unsplash.com/photo-1462531499382-5251dd4878f4?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHw4fHxkdXRjaCUyMHZpbGxhZ2UlMjBjaHVyY2glMjB0dWxpcHN8ZW58MHwwfHx8MTc5NjMyMzY5OHww&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop')  -- Owen Williams, https://unsplash.com/photos/red-and-yellow-petaled-flower-field-near-house-at-under-teal-sky-dVemmq1UaYE (Lisse, Netherlands)
) AS v(slug, url)
WHERE t.slug = v.slug AND t.is_active = true AND t.category = 'attraction'
  AND (t.image_url IS NULL OR t.image_url = '');
