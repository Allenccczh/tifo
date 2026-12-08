-- AlterTable
ALTER TABLE `job` ADD COLUMN `agent_id` INTEGER UNSIGNED NULL,
    MODIFY `team_id` INTEGER UNSIGNED NULL;

-- AlterTable
ALTER TABLE `application` ADD COLUMN `agent_id` INTEGER UNSIGNED NULL,
    MODIFY `team_id` INTEGER UNSIGNED NULL;

-- AlterTable
ALTER TABLE `message` ADD COLUMN `submission_id` VARCHAR(64) NULL;

-- CreateTable
CREATE TABLE `agent_profile` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `subject_type` VARCHAR(10) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `nationality` VARCHAR(50) NULL,
    `gender` TINYINT UNSIGNED NULL,
    `founded_year` SMALLINT UNSIGNED NULL,
    `location_province` VARCHAR(30) NOT NULL,
    `location_city` VARCHAR(30) NOT NULL,
    `resources` JSON NOT NULL,
    `description` TEXT NULL,
    `social_qr_url` VARCHAR(500) NULL,
    `gallery_urls` JSON NOT NULL,
    `proof_file_id` INTEGER UNSIGNED NULL,
    `audit_status` TINYINT NOT NULL DEFAULT 0,
    `takedown_review_pending` BOOLEAN NOT NULL DEFAULT false,
    `reject_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `agent_profile_user_id_key`(`user_id`),
    INDEX `agent_profile_audit_status_created_at_id_idx`(`audit_status`, `created_at`, `id`),
    INDEX `agent_profile_location_province_location_city_idx`(`location_province`, `location_city`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `idx_job_agent` ON `job`(`agent_id`);

-- CreateIndex
CREATE INDEX `idx_application_agent` ON `application`(`agent_id`);

-- CreateIndex
CREATE UNIQUE INDEX `message_sender_id_submission_id_key` ON `message`(`sender_id`, `submission_id`);

-- AddForeignKey
ALTER TABLE `agent_profile` ADD CONSTRAINT `agent_profile_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_profile` ADD CONSTRAINT `agent_profile_proof_file_id_fkey` FOREIGN KEY (`proof_file_id`) REFERENCES `file_record`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job` ADD CONSTRAINT `job_agent_id_fkey` FOREIGN KEY (`agent_id`) REFERENCES `agent_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application` ADD CONSTRAINT `application_agent_id_fkey` FOREIGN KEY (`agent_id`) REFERENCES `agent_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
