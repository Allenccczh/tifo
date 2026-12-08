ALTER TABLE `job_publication`
  ADD COLUMN `title` VARCHAR(60) NULL,
  ADD COLUMN `description` TEXT NULL,
  ADD COLUMN `team_name` VARCHAR(100) NULL,
  ADD COLUMN `positions` JSON NULL,
  ADD COLUMN `salary_min` INTEGER NULL,
  ADD COLUMN `salary_unit` VARCHAR(10) NULL,
  ADD COLUMN `location_province` VARCHAR(50) NULL,
  ADD COLUMN `location_city` VARCHAR(50) NULL;
