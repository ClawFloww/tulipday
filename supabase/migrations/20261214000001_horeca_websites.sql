-- Officiële website per horecazaak (knop "Bezoek website" op de locatiepagina
-- en in het kaartblad). Opgezocht op 2026-12-14; op elke site is gecontroleerd
-- dat naam en adres bij de plek horen. Uitzonderingen: Brasserie Hemels, Papa Ito
-- en 't Zeepaardje op naam en plaats; De Koele Costa via de routelink op de site.
-- "website_url is null": overschrijft niets wat al via admin is ingevuld.
-- Dorpshart Lisse ('t Vierkant) blijft leeg: dat is een plein, geen zaak.

update public.locations l
set website_url = v.url
from (values
  -- Noordwijk
  ('alexander-beach-club',             'https://www.alexanderbeach.nl/'),
  ('beachclub-o',                      'https://www.beachclubo.nl/'),
  ('bij-de-duinen',                    'https://www.bijdeduinen.com/'),
  ('branding-beach-club',              'https://brandingbeach.nl/'),
  ('cafe-de-rosser',                   'https://www.caferosser.nl/'),
  ('de-koele-costa',                   'https://www.dekoelecosta.nl/'),
  ('de-smaakmaker',                    'https://www.desmaakmakernoordwijk.nl/'),
  ('huis-ter-duin',                    'https://www.huisterduin.com/'),
  ('langs-berg-en-dal',                'https://www.langsbergendal.nl/'),
  ('lunchhuis-ons-thuis',              'https://lunchhuisonsthuis.nl/'),
  ('papa-ito-fusion-gastrobar',        'https://papa-ito.nl/'),
  ('strandclub-witsand',               'https://witsand.nl/'),
  ('t-zeepaardje',                     'https://zeepaardje.nl/'),
  ('tulum',                            'https://tulum.nl/'),
  -- Noordwijkerhout en De Zilk
  ('brasserie-op-dorp',                'https://www.brasserieopdorp.nl/'),
  ('brownies-downies-noordwijkerhout', 'https://www.browniesanddownies.nl/noordwijkerhout'),
  ('cafetaria-de-zilk',                'https://www.cafetariadezilk.nl/'),
  ('como-co',                          'https://como-co.nl/'),
  ('de-ruigenhoek',                    'https://deruigenhoek.nl/'),
  ('de-voliere',                       'https://devoliere.nl/'),
  ('wapen-van-noordwijkerhout',        'https://www.wapenvannoordwijkerhout.nl/'),
  -- Hillegom
  ('bar-restaurant-het-alternatief',   'https://www.t-alternatief.nl/'),
  ('de-bollenstreek-lunch-more',       'https://www.lunchbollenstreek.nl/'),
  ('de-soete-suikerbol',               'https://www.desoete.nl/'),
  ('eetcafe-zomerzorg',                'https://www.zomerzorg.nl/'),
  ('lunchbreek',                       'https://www.lunchbreek.nl/'),
  -- Lisse
  ('barista-cafe-lisse',               'https://www.baristacafe.nl/vestiging/lisse/'),
  ('brasserie-cafetaria-family-lisse', 'https://lisse.family.nl/'),
  ('de-heerekamer-lisse',              'https://deheerekamer.nl/'),
  ('evi-deli',                         'https://www.evideli.nl/'),
  ('funky-moose-restaurant',           'https://funkymoose.nl/'),
  ('hofboerderij',                     'https://www.kasteelkeukenhof.nl/bezoek/restaurant-de-hofboerderij'),
  ('ijssalon-min12',                   'https://www.min12.nl/lisse'),
  ('restaurant-de-vier-seizoenen',     'https://www.restaurantdevierseizoenen.nl/'),
  -- Sassenheim
  ('brasserie-hemels',                 'https://brasseriehemels.nl/'),
  ('cafe-restaurant-de-voogd',         'https://eetcafedevoogd.nl/'),
  ('enjoy-sassenheim',                 'https://www.enjoysassenheim.nl/'),
  ('op-eigen-wijze',                   'https://www.opeigenwijze.nl/'),
  -- Voorhout
  ('boerhaave-voorhout',               'https://boerhaave-voorhout.nl/'),
  ('brasserie-jill-s',                 'https://brasserie-jills.com/'),
  ('cheers-voorhout',                  'https://www.cheersvoorhout.nl/'),
  ('het-alternatief-eten-drinken',     'https://www.voorhout-alternatief.nl/'),
  ('lunchroom-ons-genoegen',           'https://www.lunchroomonsgenoegen.nl/'),
  ('t-soldaatje',                      'https://t-soldaatje.nl/'),
  ('welgelegen-kitchen-drinks',        'https://cafe-welgelegen.nl/')
) as v(slug, url)
where l.slug = v.slug
  and l.website_url is null;

-- Controle: horeca zonder website. Verwacht: alleen dorpshart-lisse-vierkant.
select slug, title from public.locations
where category = 'food' and is_active and website_url is null;
