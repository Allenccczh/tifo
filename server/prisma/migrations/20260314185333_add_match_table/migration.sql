-- CreateTable
CREATE TABLE `match` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `competition` VARCHAR(100) NOT NULL,
    `competition_type` VARCHAR(20) NOT NULL,
    `home_team` VARCHAR(100) NOT NULL,
    `home_team_short` VARCHAR(20) NOT NULL,
    `away_team` VARCHAR(100) NOT NULL,
    `away_team_short` VARCHAR(20) NOT NULL,
    `home_score` INTEGER NULL,
    `away_score` INTEGER NULL,
    `match_date` VARCHAR(20) NOT NULL,
    `match_time` VARCHAR(10) NOT NULL,
    `venue` VARCHAR(200) NOT NULL,
    `city` VARCHAR(50) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `round` VARCHAR(50) NULL,
    `highlight` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_match_competition_type`(`competition_type`),
    INDEX `idx_match_status`(`status`),
    INDEX `idx_match_date`(`match_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
