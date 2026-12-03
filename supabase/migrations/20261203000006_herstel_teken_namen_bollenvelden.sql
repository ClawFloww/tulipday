-- Herstel: bij het kopieren van 20261203000005 werd het scheidingsteken
-- "middle dot" (U+00B7) verkeerd gecodeerd als "U+00AC U+2211". Alleen ASCII in
-- deze SQL (chr()), zodat het klembord niets kan verminken.

UPDATE locations
SET title = replace(title, chr(172) || chr(8721), chr(183))
WHERE category = 'flower_field'
  AND position(chr(172) || chr(8721) in title) > 0;
