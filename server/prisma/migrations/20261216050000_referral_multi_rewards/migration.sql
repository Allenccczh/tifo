ALTER TABLE `referral` ADD COLUMN `completed_at` DATETIME(3) NULL;

-- Only currently qualifying invitations can be reconstructed from the old data.
UPDATE `referral` r
JOIN `user` u ON u.id = r.referred_user_id AND u.is_active = 1
JOIN `team_profile` t ON t.user_id = u.id
SET r.completed_at = CURRENT_TIMESTAMP(3)
WHERE EXISTS (
    SELECT 1 FROM `job` j
    WHERE j.published_by_id = u.id AND j.team_id IS NOT NULL
      AND j.status = 'published' AND j.audit_status = 1 AND j.deleted_at IS NULL
);

-- Preserve the first claim (including legacy claims awaiting a link).
ALTER TABLE `referral_reward`
    ADD COLUMN `sequence` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    ADD UNIQUE INDEX `uk_referral_reward_user_sequence` (`user_id`, `sequence`);
ALTER TABLE `referral_reward` DROP INDEX `uk_referral_reward_user`;

CREATE INDEX `idx_referral_reward_link_user` ON `referral_reward_link` (`assigned_user_id`);
ALTER TABLE `referral_reward_link` DROP INDEX `uk_referral_reward_link_user`;
