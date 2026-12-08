-- CreateTable
CREATE TABLE `team_match_publication` (
    `match_id` INTEGER UNSIGNED NOT NULL,
    `request_id` VARCHAR(64) NOT NULL,
    `home_team_id` INTEGER UNSIGNED NULL,
    `away_team_id` INTEGER UNSIGNED NULL,
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cursor_user_id` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `completed_at` DATETIME(3) NULL,

    UNIQUE INDEX `team_match_publication_request_id_key`(`request_id`),
    INDEX `team_match_publication_completed_at_published_at_idx`(`completed_at`, `published_at`),
    PRIMARY KEY (`match_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `team_match_reminder` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `team_id` INTEGER UNSIGNED NOT NULL,
    `recipient_openid` VARCHAR(64) NULL,
    `available_since` DATETIME(3) NULL,
    `sending_match_id` INTEGER UNSIGNED NULL,
    `sending_at` DATETIME(3) NULL,
    `last_outcome` VARCHAR(16) NULL,

    INDEX `team_match_reminder_template_id_team_id_available_since_user_idx`(`template_id`, `team_id`, `available_since`, `user_id`),
    PRIMARY KEY (`user_id`, `template_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `team_match_reminder_decision` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `attempt_id` VARCHAR(64) NOT NULL,
    `team_id` INTEGER UNSIGNED NOT NULL,
    `decision` VARCHAR(8) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`user_id`, `template_id`, `attempt_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `team_match_reminder_delivery` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `match_id` INTEGER UNSIGNED NOT NULL,
    `team_id` INTEGER UNSIGNED NOT NULL,
    `status` VARCHAR(16) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    INDEX `team_match_reminder_delivery_template_id_status_created_at_idx`(`template_id`, `status`, `created_at`),
    PRIMARY KEY (`user_id`, `template_id`, `match_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `team_match_publication` ADD CONSTRAINT `team_match_publication_match_id_fkey` FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `team_match_reminder` ADD CONSTRAINT `team_match_reminder_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `team_match_reminder_decision` ADD CONSTRAINT `team_match_reminder_decision_user_id_template_id_fkey` FOREIGN KEY (`user_id`, `template_id`) REFERENCES `team_match_reminder`(`user_id`, `template_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `team_match_reminder_delivery` ADD CONSTRAINT `team_match_reminder_delivery_user_id_template_id_fkey` FOREIGN KEY (`user_id`, `template_id`) REFERENCES `team_match_reminder`(`user_id`, `template_id`) ON DELETE CASCADE ON UPDATE CASCADE;
