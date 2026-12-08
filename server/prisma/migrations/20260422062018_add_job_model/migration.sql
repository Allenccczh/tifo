-- CreateTable
CREATE TABLE `job` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `team_id` INTEGER UNSIGNED NOT NULL,
    `title` VARCHAR(60) NOT NULL,
    `positions` JSON NOT NULL,
    `headcount` TINYINT UNSIGNED NOT NULL,
    `salary_min` INTEGER NULL,
    `salary_max` INTEGER NULL,
    `salary_unit` VARCHAR(10) NULL,
    `location_province` VARCHAR(50) NULL,
    `location_city` VARCHAR(50) NULL,
    `requirements` TEXT NULL,
    `description` TEXT NULL,
    `match_id` INTEGER UNSIGNED NULL,
    `deadline` DATETIME(3) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'draft',
    `audit_status` TINYINT NOT NULL DEFAULT 0,
    `reject_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_job_team`(`team_id`),
    INDEX `idx_job_status_audit`(`status`, `audit_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `job` ADD CONSTRAINT `job_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `team_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job` ADD CONSTRAINT `job_match_id_fkey` FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
