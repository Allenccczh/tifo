ALTER TABLE `user` ADD COLUMN `last_active_at` DATETIME(3) NULL;
CREATE INDEX `idx_user_last_active` ON `user`(`last_active_at`);
ALTER TABLE `player_profile` ADD COLUMN `profile_score` TINYINT UNSIGNED NOT NULL DEFAULT 0;
CREATE INDEX `idx_player_discovery_quality` ON `player_profile`(`is_verified`, `profile_score`);
ALTER TABLE `team_profile` ADD COLUMN `profile_score` TINYINT UNSIGNED NOT NULL DEFAULT 0;
CREATE INDEX `idx_team_discovery_quality` ON `team_profile`(`is_verified`, `profile_score`);
