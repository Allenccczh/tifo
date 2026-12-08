ALTER TABLE `message`
    ADD COLUMN `sender_role` VARCHAR(20) NULL,
    ADD COLUMN `recipient_role` VARCHAR(20) NULL;

CREATE INDEX `idx_message_sender_role` ON `message`(`sender_id`, `sender_role`);
CREATE INDEX `idx_message_recipient_role_read` ON `message`(`recipient_id`, `recipient_role`, `read_at`);
