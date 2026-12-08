-- CreateTable
CREATE TABLE `user_role_v2` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `role` VARCHAR(20) NOT NULL,
    `granted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `granted_by` INTEGER UNSIGNED NULL,

    INDEX `idx_user_role_role`(`role`),
    UNIQUE INDEX `uk_user_role_v2`(`user_id`, `role`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_role_v2` ADD CONSTRAINT `user_role_v2_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_role_v2` ADD CONSTRAINT `user_role_v2_granted_by_fkey` FOREIGN KEY (`granted_by`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill from current userType pointer
INSERT INTO `user_role_v2` (`user_id`, `role`, `granted_at`, `granted_by`)
SELECT `id`,
       CASE `user_type` WHEN 1 THEN 'player' WHEN 2 THEN 'team' WHEN 9 THEN 'admin' END,
       `created_at`,
       NULL
FROM `user`
WHERE `user_type` IN (1, 2, 9);

-- Cover users with a PlayerProfile whose userType drifted away from 'player'
INSERT IGNORE INTO `user_role_v2` (`user_id`, `role`, `granted_at`)
SELECT `user_id`, 'player', `created_at` FROM `player_profile`;

-- Same for TeamProfile
INSERT IGNORE INTO `user_role_v2` (`user_id`, `role`, `granted_at`)
SELECT `user_id`, 'team', `created_at` FROM `team_profile`;
