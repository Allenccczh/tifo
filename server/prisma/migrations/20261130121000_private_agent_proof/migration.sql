CREATE TABLE `agent_proof` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `mime_type` VARCHAR(20) NOT NULL,
    `data` LONGBLOB NOT NULL,
    INDEX `agent_proof_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `agent_proof_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `agent_proof` (`id`, `user_id`, `mime_type`, `data`)
SELECT f.`id`, f.`user_id`, b.`mime_type`, b.`data`
FROM `file_record` f JOIN `image_backup` b ON b.`file_record_id` = f.`id`
WHERE f.`purpose` = 'agent_company_proof' AND f.`file_url` LIKE '/agent-proofs/%';

ALTER TABLE `agent_profile` DROP FOREIGN KEY `agent_profile_proof_file_id_fkey`;
ALTER TABLE `agent_profile` ADD CONSTRAINT `agent_profile_proof_file_id_fkey` FOREIGN KEY (`proof_file_id`) REFERENCES `agent_proof`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

DELETE FROM `file_record` WHERE `purpose` = 'agent_company_proof' AND `file_url` LIKE '/agent-proofs/%';

ALTER TABLE `job_reminder` ADD COLUMN `supports_agent` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `chat_reminder` ADD COLUMN `supports_agent` BOOLEAN NOT NULL DEFAULT false;
