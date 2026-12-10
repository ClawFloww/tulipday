-- Echte foto's van historische plekken, van Wikimedia Commons, als kopie in
-- Supabase Storage (location-images/commons/<slug>.jpg, geüpload met
-- scripts/import-commons-photos.mjs; dat script eerst draaien).
-- Naamsvermelding volgens de licentie: fotograaf + licentie in image_credit_name,
-- link naar de bestandspagina in image_credit_url (PhotoCredit toont dan "Wikimedia Commons").
--
-- Vult alleen plekken zonder foto. Uitzondering: Museum De Zwarte Tulp had een
-- Unsplash-sfeerbeeld, dat wordt vervangen door een foto van het museum zelf.
-- Kasteel Keukenhof en Ruïne van Teylingen houden hun eigen foto; voor het
-- afgezande landschap aan de Leidsevaart is geen foto van de plek gevonden.

WITH foto (slug, credit_name, credit_url) AS (VALUES
  ('museum-de-zwarte-tulp',                    'Camoz87 (publiek domein)',          'https://commons.wikimedia.org/wiki/File:Museum_De_Zwarte_Tulp_-_Lisse.jpg'),
  ('achterweg-lisse',                          'Sneeuwvlakte (CC BY-SA 4.0)',       'https://commons.wikimedia.org/wiki/File:Achterweg_8_-_Lisse_(2025).jpg'),
  ('huys-dever',                               'Marcelmulder68 (CC BY-SA 3.0 NL)',  'https://commons.wikimedia.org/wiki/File:T%27_Huys_Dever.JPG'),
  ('bollenschuur-zuider-leidsevaart-hillegom', 'Joris (CC BY-SA 3.0)',              'https://commons.wikimedia.org/wiki/File:Bollenschuur_Ruigrok_-_Hillegom.JPG'),
  ('station-voorhout-oude-lijn',               'Sneeuwvlakte (CC BY-SA 4.0)',       'https://commons.wikimedia.org/wiki/File:Station_Voorhout_(2023)-17.jpg'),
  ('hortus-botanicus-leiden',                  'Roger Veringmeier (CC BY 4.0)',     'https://commons.wikimedia.org/wiki/File:Hortus_botanicus_Leiden.jpg'),
  ('gemaal-de-cruquius',                       'Caspar (CC BY-SA 2.5)',             'https://commons.wikimedia.org/wiki/File:Pumping_engine_Cruquius.jpg'),
  ('hortus-bulborum',                          'Hans A. Rosbach (CC BY-SA 3.0)',    'https://commons.wikimedia.org/wiki/File:Hortus_Bulborum_2014-04-24-05.jpg'),
  ('historische-tuin-aalsmeer',                'IJsbrand Heins (CC BY-SA 4.0)',     'https://commons.wikimedia.org/wiki/File:Overzicht_historische_tuin_met_molen_op_de_achtergrond_-_Aalsmeer_-_20404545_-_RCE.jpg'),
  ('frans-hals-museum',                        'Mcke (CC BY-SA 3.0)',               'https://commons.wikimedia.org/wiki/File:Oudemannenhuis_toegangspoort_(Haarlem).JPG')
)
UPDATE locations l
SET image_url         = 'https://xjwdvqjswygkibyefnjj.supabase.co/storage/v1/object/public/location-images/commons/' || f.slug || '.jpg',
    image_credit_name = f.credit_name,
    image_credit_url  = f.credit_url
FROM foto f
WHERE l.slug = f.slug
  AND (l.image_url IS NULL OR l.image_url = ''
       OR (l.slug = 'museum-de-zwarte-tulp' AND l.image_url LIKE 'https://images.unsplash.com/%'));
