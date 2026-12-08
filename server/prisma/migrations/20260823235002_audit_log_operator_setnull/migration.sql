-- DropForeignKey
ALTER TABLE `audit_log` DROP FOREIGN KEY `audit_log_operator_id_fkey`;

-- AlterTable
ALTER TABLE `audit_log` MODIFY `operator_id` INTEGER UNSIGNED NULL;

-- AddForeignKey
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
