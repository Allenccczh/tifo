ALTER TABLE `player_profile`
  ADD COLUMN `identity_verified_at` DATETIME(3) NULL,
  ADD COLUMN `identity_verification_request_id` VARCHAR(64) NULL,
  ADD COLUMN `identity_verify_attempt_date` DATE NULL,
  ADD COLUMN `identity_verify_attempt_count` TINYINT UNSIGNED NOT NULL DEFAULT 0;
