-- CreateTable
CREATE TABLE `profile_review` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `profile_id` INTEGER UNSIGNED NOT NULL,
    `submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `outcome` VARCHAR(10) NULL,
    `resolved_at` DATETIME(3) NULL,
    `reason` TEXT NULL,
    `recipient_openid` VARCHAR(64) NULL,
    `template_id` VARCHAR(64) NULL,
    `delivery_state` VARCHAR(16) NULL,
    `claimed_at` DATETIME(3) NULL,

    INDEX `profile_review_user_id_kind_id_idx`(`user_id`, `kind`, `id`),
    INDEX `profile_review_kind_profile_id_outcome_idx`(`kind`, `profile_id`, `outcome`),
    INDEX `profile_review_delivery_state_id_idx`(`delivery_state`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `profile_review_decision` (
    `review_id` INTEGER UNSIGNED NOT NULL,
    `attempt_id` VARCHAR(64) NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `decision` VARCHAR(8) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`review_id`, `attempt_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `profile_review` ADD CONSTRAINT `profile_review_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `profile_review_decision` ADD CONSTRAINT `profile_review_decision_review_id_fkey` FOREIGN KEY (`review_id`) REFERENCES `profile_review`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
