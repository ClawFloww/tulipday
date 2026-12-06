-- Horeca (category food) heeft geen fotoscore.
UPDATE locations
SET photo_score = NULL
WHERE category = 'food' AND photo_score IS NOT NULL;

ALTER TABLE locations
  DROP CONSTRAINT IF EXISTS locations_food_no_photo_score;

ALTER TABLE locations
  ADD CONSTRAINT locations_food_no_photo_score
  CHECK (category IS DISTINCT FROM 'food' OR photo_score IS NULL);
