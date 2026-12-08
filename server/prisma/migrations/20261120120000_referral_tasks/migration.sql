CREATE TABLE `referral` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `referrer_id` INTEGER UNSIGNED NOT NULL,
    `referred_user_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_referral_referred_user`(`referred_user_id`),
    INDEX `idx_referral_referrer`(`referrer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `referral_reward` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `claimed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_referral_reward_user`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `referral` ADD CONSTRAINT `fk_referral_referrer` FOREIGN KEY (`referrer_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `referral` ADD CONSTRAINT `fk_referral_referred_user` FOREIGN KEY (`referred_user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `referral_reward` ADD CONSTRAINT `fk_referral_reward_user` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
