-- AlterTable: soft delete for job postings (null = active)
ALTER TABLE `job` ADD COLUMN `deleted_at` DATETIME(3) NULL;
