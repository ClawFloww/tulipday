-- Unsplash-foto's (hotlink, volgens de API-richtlijnen) voor de laatste lege horeca
-- en fietsverhuur, met naamsvermelding van de fotograaf. Vult alleen lege plekken.

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1509722747041-616f39b57569?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHwxfHxzYW5kd2ljaCUyMGx1bmNoJTIwY2FmZXxlbnwwfDB8fHwxNzk2MzI0OTE3fDA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Raphael Nogueira',
    image_credit_url = 'https://unsplash.com/@phaelnogueira'
WHERE slug = 'lunchbreek'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1769434128977-d7619fd4d74e?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHw1fHxhcHBsZSUyMHBpZSUyMGNvZmZlZSUyMGNhZmV8ZW58MHwwfHx8MTc5NjMyNDkxOHww&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Mila',
    image_credit_url = 'https://unsplash.com/@imoflow_me'
WHERE slug = 'de-smaakmaker'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1701280315444-44f1fce134d0?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHw0fHxwYW5jYWtlcyUyMGZhbWlseXxlbnwwfDB8fHwxNzk2MzI0OTIxfDA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'The Design Lady',
    image_credit_url = 'https://unsplash.com/@sarah35'
WHERE slug = 'de-soete-suikerbol'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');

UPDATE locations
SET image_url = 'https://images.unsplash.com/photo-1774235507384-b09cf971ae7a?ixid=M3w5Mjk0MTZ8MHwxfHNlYXJjaHw0fHxkdXRjaCUyMGJpY3ljbGVzJTIwdHVsaXBzfGVufDB8MHx8fDE3OTYzMjQ5MjJ8MA&ixlib=rb-4.1.0&w=1600&q=80&fm=jpg&fit=crop',
    image_credit_name = 'Zach Kessinger',
    image_credit_url = 'https://unsplash.com/@wonderwallphotos'
WHERE slug = 'rent-a-bike-van-dam-lisse'
  AND is_active = true
  AND (image_url IS NULL OR image_url = '');
