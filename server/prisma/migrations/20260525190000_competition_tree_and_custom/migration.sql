-- T12/T15: Competition tree + TeamProfile.customCompetition
ALTER TABLE `competition`
  ADD COLUMN `parent_id` INT UNSIGNED NULL AFTER `level`,
  ADD INDEX `idx_competition_parent` (`parent_id`),
  ADD CONSTRAINT `competition_parent_id_fkey`
    FOREIGN KEY (`parent_id`) REFERENCES `competition`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `team_profile`
  ADD COLUMN `custom_competition` VARCHAR(100) NULL AFTER `competitions`;
