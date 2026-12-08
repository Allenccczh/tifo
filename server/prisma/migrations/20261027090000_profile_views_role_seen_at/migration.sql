ALTER TABLE `user`
  ADD COLUMN `player_profile_views_seen_at` DATETIME(3) NULL,
  ADD COLUMN `team_profile_views_seen_at` DATETIME(3) NULL;

UPDATE `user`
SET `player_profile_views_seen_at` = `profile_views_seen_at`,
    `team_profile_views_seen_at` = `profile_views_seen_at`;
