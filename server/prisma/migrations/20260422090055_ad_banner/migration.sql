-- CreateTable
CREATE TABLE `ad_banner` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `image_url` VARCHAR(500) NOT NULL,
    `link_type` VARCHAR(20) NOT NULL,
    `link_value` VARCHAR(500) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `start_at` DATETIME(3) NULL,
    `end_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_banner_enabled_sort`(`enabled`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
