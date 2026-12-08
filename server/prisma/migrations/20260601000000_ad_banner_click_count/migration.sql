-- Add click tracking counter to ad banners
ALTER TABLE `ad_banner` ADD COLUMN `click_count` INT NOT NULL DEFAULT 0;
