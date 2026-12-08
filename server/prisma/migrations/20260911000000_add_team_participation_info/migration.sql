ALTER TABLE `team_profile`
  ADD COLUMN `competition_location_province` VARCHAR(30) NULL,
  ADD COLUMN `competition_location_city` VARCHAR(30) NULL,
  ADD COLUMN `competition_name` VARCHAR(100) NULL;
