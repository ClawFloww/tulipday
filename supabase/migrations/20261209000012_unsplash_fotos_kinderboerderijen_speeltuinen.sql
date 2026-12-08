-- Unsplash-foto's (hotlink, volgens de API-richtlijnen) voor de laatste vier
-- kinderboerderijen en twee speeltuinen zonder foto, met naamsvermelding van de
-- fotograaf. Sfeerbeelden, niet de plek zelf. Vult alleen lege plekken.

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1700543085570-fbea211a0c4d?ixid=M3w5Mjk0MTZ8MHwxfGFsbHx8fHx8fHx8fDE3OTY3NjQ3NDF8&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Patrick',
    image_credit_url = 'https://unsplash.com/@patrickphotog'
WHERE slug = 'kinderboerderij-saksenhoeve'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1702110823816-aca074b5ef26?ixid=M3w5Mjk0MTZ8MHwxfGFsbHx8fHx8fHx8fDE3OTY3NjQ3NDF8&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Lotte van Koppen',
    image_credit_url = 'https://unsplash.com/@lottevankoppen'
WHERE slug = 'kinderboerderij-poelepetaat'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1535979863199-3c77338429a0?ixid=M3w5Mjk0MTZ8MHwxfGFsbHx8fHx8fHx8fDE3OTY3NjQ3NDF8&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Bill Fairs',
    image_credit_url = 'https://unsplash.com/@moonboyz'
WHERE slug = 'kinderboerderij-de-klaprooshof'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1484557985045-edf25e08da73?ixid=M3w5Mjk0MTZ8MHwxfGFsbHx8fHx8fHx8fDE3OTY3NjQ3NDJ8&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Sam Carter',
    image_credit_url = 'https://unsplash.com/@samdc'
WHERE slug = 'kinderboerderij-t-schaapsherdertje'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1763745806076-dbb99c886c9b?ixid=M3w5Mjk0MTZ8MHwxfGFsbHx8fHx8fHx8fDE3OTY3NjQ3NDJ8&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Brett Jordan',
    image_credit_url = 'https://unsplash.com/@brett_jordan'
WHERE slug = 'speeltuin-de-duinrand'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1596997000103-e597b3ca50df?ixid=M3w5Mjk0MTZ8MHwxfGFsbHx8fHx8fHx8fDE3OTY3NjQ3NDN8&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Oakville Dude',
    image_credit_url = 'https://unsplash.com/@oakvilledude'
WHERE slug = 'speeltuinvereniging-marijke'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');
