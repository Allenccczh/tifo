-- AlterTable: persist the team's decision on an application so the applicant can see the outcome
ALTER TABLE `application` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'pending';
ALTER TABLE `application` ADD COLUMN `decided_at` DATETIME(3) NULL;
ALTER TABLE `application` ADD COLUMN `decision_reason` VARCHAR(255) NULL;
ALTER TABLE `application` ADD COLUMN `viewed_by_player` BOOLEAN NOT NULL DEFAULT false;
