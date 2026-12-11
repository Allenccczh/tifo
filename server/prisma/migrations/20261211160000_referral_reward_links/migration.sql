-- AlterTable
ALTER TABLE `referral_reward` ADD COLUMN `reward_link_id` INTEGER UNSIGNED NULL;

-- CreateTable
CREATE TABLE `referral_reward_link` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `url` VARCHAR(1000) NOT NULL,
    `url_hash` CHAR(64) NOT NULL,
    `note` VARCHAR(100) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'available',
    `assigned_user_id` INTEGER UNSIGNED NULL,
    `assigned_at` DATETIME(3) NULL,
    `created_by` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_referral_reward_link_url_hash`(`url_hash`),
    UNIQUE INDEX `uk_referral_reward_link_user`(`assigned_user_id`),
    INDEX `idx_referral_reward_link_status_id`(`status`, `id`),
    INDEX `idx_referral_reward_link_assigned_at`(`assigned_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `uk_referral_reward_link` ON `referral_reward`(`reward_link_id`);

-- AddForeignKey
ALTER TABLE `referral_reward` ADD CONSTRAINT `fk_referral_reward_link` FOREIGN KEY (`reward_link_id`) REFERENCES `referral_reward_link`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `referral_reward_link` ADD CONSTRAINT `fk_referral_reward_link_assignee` FOREIGN KEY (`assigned_user_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `referral_reward_link` ADD CONSTRAINT `fk_referral_reward_link_creator` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
