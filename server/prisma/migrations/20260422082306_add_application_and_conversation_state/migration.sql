-- CreateTable
CREATE TABLE `application` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `player_id` INTEGER UNSIGNED NOT NULL,
    `job_id` INTEGER UNSIGNED NULL,
    `team_id` INTEGER UNSIGNED NOT NULL,
    `resume_type` VARCHAR(20) NOT NULL,
    `conversation_id` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_application_player_created`(`player_id`, `created_at`),
    INDEX `idx_application_job`(`job_id`),
    INDEX `idx_application_team`(`team_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `conversation_state` (
    `conversation_id` VARCHAR(80) NOT NULL,
    `initiator_user_id` INTEGER UNSIGNED NOT NULL,
    `recipient_user_id` INTEGER UNSIGNED NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `first_message_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `activated_at` DATETIME(3) NULL,

    INDEX `idx_conv_state_status`(`status`),
    PRIMARY KEY (`conversation_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `application` ADD CONSTRAINT `application_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `player_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application` ADD CONSTRAINT `application_job_id_fkey` FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application` ADD CONSTRAINT `application_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `team_profile`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
