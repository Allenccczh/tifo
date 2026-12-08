ALTER TABLE `player_profile`
  ADD COLUMN `pro_highlights_items` JSON NULL,
  ADD COLUMN `amateur_highlights_items` JSON NULL,
  ADD COLUMN `campus_highlights_items` JSON NULL;
UPDATE `player_profile` SET `pro_highlights_items` = CASE WHEN `pro_highlights` IS NULL OR TRIM(`pro_highlights`) = '' THEN JSON_ARRAY() ELSE JSON_ARRAY(`pro_highlights`) END;
UPDATE `player_profile` SET `amateur_highlights_items` = CASE WHEN `amateur_highlights` IS NULL OR TRIM(`amateur_highlights`) = '' THEN JSON_ARRAY() ELSE JSON_ARRAY(`amateur_highlights`) END;
UPDATE `player_profile` SET `campus_highlights_items` = CASE WHEN `campus_highlights` IS NULL OR TRIM(`campus_highlights`) = '' THEN JSON_ARRAY() ELSE JSON_ARRAY(`campus_highlights`) END;
ALTER TABLE `player_profile`
  DROP COLUMN `pro_highlights`, CHANGE COLUMN `pro_highlights_items` `pro_highlights` JSON NOT NULL DEFAULT (JSON_ARRAY()),
  DROP COLUMN `amateur_highlights`, CHANGE COLUMN `amateur_highlights_items` `amateur_highlights` JSON NOT NULL DEFAULT (JSON_ARRAY()),
  DROP COLUMN `campus_highlights`, CHANGE COLUMN `campus_highlights_items` `campus_highlights` JSON NOT NULL DEFAULT (JSON_ARRAY());
UPDATE `player_draft` SET `data` = JSON_SET(`data`, '$.proHighlights', CASE WHEN JSON_TYPE(JSON_EXTRACT(`data`, '$.proHighlights')) = 'NULL' OR TRIM(JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.proHighlights'))) = '' THEN JSON_ARRAY() ELSE JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.proHighlights'))) END) WHERE JSON_CONTAINS_PATH(`data`, 'one', '$.proHighlights') AND JSON_TYPE(JSON_EXTRACT(`data`, '$.proHighlights')) IN ('STRING', 'NULL');
UPDATE `player_draft` SET `data` = JSON_SET(`data`, '$.amateurHighlights', CASE WHEN JSON_TYPE(JSON_EXTRACT(`data`, '$.amateurHighlights')) = 'NULL' OR TRIM(JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.amateurHighlights'))) = '' THEN JSON_ARRAY() ELSE JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.amateurHighlights'))) END) WHERE JSON_CONTAINS_PATH(`data`, 'one', '$.amateurHighlights') AND JSON_TYPE(JSON_EXTRACT(`data`, '$.amateurHighlights')) IN ('STRING', 'NULL');
UPDATE `player_draft` SET `data` = JSON_SET(`data`, '$.campusHighlights', CASE WHEN JSON_TYPE(JSON_EXTRACT(`data`, '$.campusHighlights')) = 'NULL' OR TRIM(JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.campusHighlights'))) = '' THEN JSON_ARRAY() ELSE JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`data`, '$.campusHighlights'))) END) WHERE JSON_CONTAINS_PATH(`data`, 'one', '$.campusHighlights') AND JSON_TYPE(JSON_EXTRACT(`data`, '$.campusHighlights')) IN ('STRING', 'NULL');
