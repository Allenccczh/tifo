-- AlterTable
ALTER TABLE `user` ADD COLUMN `incognito_view` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `user` ADD COLUMN `profile_views_seen_at` DATETIME(3) NULL;
