ALTER TABLE `job` ADD COLUMN `published_by_id` INTEGER UNSIGNED NULL;
CREATE INDEX `idx_job_publisher` ON `job`(`published_by_id`);
ALTER TABLE `job` ADD CONSTRAINT `fk_job_publisher` FOREIGN KEY (`published_by_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
