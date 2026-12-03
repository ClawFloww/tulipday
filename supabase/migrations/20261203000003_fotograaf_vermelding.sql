-- Naamsvermelding voor foto's van Unsplash (vereist door de Unsplash API-richtlijnen).
-- image_credit_name: naam van de fotograaf; image_credit_url: profiel van de fotograaf op Unsplash.

ALTER TABLE locations
  ADD COLUMN IF NOT EXISTS image_credit_name text,
  ADD COLUMN IF NOT EXISTS image_credit_url text;

UPDATE locations AS t
SET image_credit_name = v.name, image_credit_url = v.url
FROM (VALUES
  ('bloemencorso-bollenstreek', 'Teodora Vaklinska', 'https://unsplash.com/@tea_in_deventer'),
  ('bloemenmozaieken-de-zilk', 'Teodora Vaklinska', 'https://unsplash.com/@tea_in_deventer'),
  ('museum-de-zwarte-tulp', 'Job Vermeulen', 'https://unsplash.com/@job_vermeulen'),
  ('voorhout-bloemendorp', 'Owen Williams', 'https://unsplash.com/@owenw')
) AS v(slug, name, url)
WHERE t.slug = v.slug AND t.image_url LIKE 'https://images.unsplash.com/%';
