-- CreateTable
CREATE TABLE `chat_reminder` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `prompted_at` DATETIME(3) NULL,
    `granted_at` DATETIME(3) NULL,
    `first_message_id` INTEGER UNSIGNED NULL,
    `due_at` DATETIME(3) NULL,
    `sending_message_id` INTEGER UNSIGNED NULL,
    `sending_at` DATETIME(3) NULL,
    `last_outcome` VARCHAR(20) NULL,
    `last_sent_message_id` INTEGER UNSIGNED NULL,

    INDEX `chat_reminder_template_id_due_at_idx`(`template_id`, `due_at`),
    PRIMARY KEY (`user_id`, `template_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_reminder_decision` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `attempt_id` VARCHAR(64) NOT NULL,
    `decision` VARCHAR(12) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`user_id`, `template_id`, `attempt_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_reminder_device` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `device_id` VARCHAR(64) NOT NULL,
    `sequence` INTEGER UNSIGNED NOT NULL,
    `background_at` DATETIME(3) NULL,

    PRIMARY KEY (`user_id`, `device_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `chat_reminder` ADD CONSTRAINT `chat_reminder_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chat_reminder_decision` ADD CONSTRAINT `chat_reminder_decision_user_id_template_id_fkey` FOREIGN KEY (`user_id`, `template_id`) REFERENCES `chat_reminder`(`user_id`, `template_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chat_reminder_device` ADD CONSTRAINT `chat_reminder_device_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

