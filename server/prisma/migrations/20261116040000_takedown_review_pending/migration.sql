ALTER TABLE `player_profile` ADD COLUMN `takedown_review_pending` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `team_profile` ADD COLUMN `takedown_review_pending` BOOLEAN NOT NULL DEFAULT false;
