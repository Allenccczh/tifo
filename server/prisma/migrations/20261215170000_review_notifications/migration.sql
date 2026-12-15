-- CreateTable
CREATE TABLE `wechat_official_follower` (
    `key` CHAR(64) NOT NULL,
    `app_id` VARCHAR(64) NOT NULL,
    `openid` VARCHAR(64) NULL,
    `unionid` VARCHAR(64) NULL,
    `followed_at` DATETIME(3) NULL,
    `event_at` DATETIME(3) NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `wechat_official_follower_app_id_unionid_key`(`app_id`, `unionid`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `review_notification_setting` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `app_id` VARCHAR(64) NOT NULL,
    `identity_key` CHAR(64) NOT NULL,
    `enabled` BOOLEAN NOT NULL,
    `consented_at` DATETIME(3) NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `review_notification_delivery` (
    `review_id` INTEGER UNSIGNED NOT NULL,
    `app_id` VARCHAR(64) NOT NULL,
    `recipient_key` CHAR(64) NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'pending',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `available_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `claimed_at` DATETIME(3) NULL,
    `msg_id` VARCHAR(64) NULL,
    `last_error` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `review_notification_delivery_status_available_at_idx`(`status`, `available_at`),
    UNIQUE INDEX `review_notification_delivery_app_id_msg_id_key`(`app_id`, `msg_id`),
    PRIMARY KEY (`review_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `review_notification_setting` ADD CONSTRAINT `review_notification_setting_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_notification_delivery` ADD CONSTRAINT `review_notification_delivery_review_id_fkey` FOREIGN KEY (`review_id`) REFERENCES `profile_review`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
