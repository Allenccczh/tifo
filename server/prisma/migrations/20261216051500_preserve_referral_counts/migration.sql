-- Removing an invitee must not revoke the inviter's earned rewards.
ALTER TABLE `referral` DROP FOREIGN KEY `fk_referral_referred_user`;
ALTER TABLE `referral`
    MODIFY COLUMN `referred_user_id` INTEGER UNSIGNED NULL,
    ADD CONSTRAINT `fk_referral_referred_user`
        FOREIGN KEY (`referred_user_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
