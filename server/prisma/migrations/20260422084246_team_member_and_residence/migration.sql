-- AlterTable
ALTER TABLE `player_profile` ADD COLUMN `residence_location` VARCHAR(50) NULL;

-- CreateTable
CREATE TABLE `team_member` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `team_id` INTEGER UNSIGNED NOT NULL,
    `player_id` INTEGER UNSIGNED NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `invited_by` INTEGER UNSIGNED NULL,
    `invited_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `joined_at` DATETIME(3) NULL,

    INDEX `idx_team_member_player_status`(`player_id`, `status`),
    INDEX `idx_team_member_team_status`(`team_id`, `status`),
    UNIQUE INDEX `uk_team_member`(`team_id`, `player_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `team_member` ADD CONSTRAINT `team_member_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `team_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `team_member` ADD CONSTRAINT `team_member_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `player_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
