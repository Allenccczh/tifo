-- CreateTable
CREATE TABLE `profile_view` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `viewer_id` INTEGER UNSIGNED NOT NULL,
    `viewer_role` VARCHAR(20) NOT NULL,
    `target_id` INTEGER UNSIGNED NOT NULL,
    `target_type` VARCHAR(20) NOT NULL,
    `viewed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_pv_target_time`(`target_id`, `target_type`, `viewed_at`),
    INDEX `idx_pv_viewer_time`(`viewer_id`, `viewed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
