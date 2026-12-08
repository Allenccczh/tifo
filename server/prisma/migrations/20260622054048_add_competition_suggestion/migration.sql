-- CreateTable
CREATE TABLE `competition_suggestion` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `region` VARCHAR(100) NULL,
    `note` VARCHAR(500) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `competition_id` INTEGER UNSIGNED NULL,
    `reviewer_id` INTEGER UNSIGNED NULL,
    `review_note` VARCHAR(500) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_comp_suggestion_user`(`user_id`),
    INDEX `idx_comp_suggestion_status`(`status`),
    INDEX `idx_comp_suggestion_competition`(`competition_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `competition_suggestion` ADD CONSTRAINT `competition_suggestion_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `competition_suggestion` ADD CONSTRAINT `competition_suggestion_reviewer_id_fkey` FOREIGN KEY (`reviewer_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `competition_suggestion` ADD CONSTRAINT `competition_suggestion_competition_id_fkey` FOREIGN KEY (`competition_id`) REFERENCES `competition`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
