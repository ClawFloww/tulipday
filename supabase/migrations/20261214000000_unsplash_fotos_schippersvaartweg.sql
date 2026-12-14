-- Unsplash-foto's (hotlink, volgens de API-richtlijnen) voor de twee velden aan de
-- Schippersvaartweg, met naamsvermelding van de fotograaf. Sfeerbeelden, niet de
-- plek zelf. Vervangt alleen de huidige foto's (fields/<id>.jpg); die bestanden
-- blijven in Storage staan.

-- https://unsplash.com/photos/a-field-of-flowers-with-a-house-in-the-background-Ady-m3DK2Mg
UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1683486030344-c559008db0b4?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHwxN3x8dHVsaXAlMjBmaWVsZCUyMGxpc3NlJTIwbmV0aGVybGFuZHN8ZW58MHwwfHx8MTc5NzI3NjQ1M3ww&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Baranivignesh Prakash',
    image_credit_url = 'https://unsplash.com/@baranivignesh_finland'
WHERE slug = 'schippersvaartweg-1'
  AND image_url LIKE '%/location-images/fields/%';

-- https://unsplash.com/photos/a-vast-field-of-white-tulips-879hnscC8k0
UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1744123447701-15010469516e?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHw0fHx0dWxpcCUyMGZpZWxkJTIwbm9vcmR3aWprfGVufDB8MHx8fDE3OTcyNzY0NTN8MA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Artem Shuba',
    image_credit_url = 'https://unsplash.com/@ashuba'
WHERE slug = 'schippersvaartweg-2'
  AND image_url LIKE '%/location-images/fields/%';
