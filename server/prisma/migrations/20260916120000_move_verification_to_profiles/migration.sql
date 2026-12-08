ALTER TABLE `player_profile`
  ADD COLUMN `is_verified` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `team_profile`
  ADD COLUMN `is_verified` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `user`
  DROP COLUMN `is_verified`;
