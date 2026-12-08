-- AlterTable
ALTER TABLE `match` ADD COLUMN `away_team_id` INTEGER UNSIGNED NULL,
    ADD COLUMN `home_team_id` INTEGER UNSIGNED NULL;

-- CreateIndex
CREATE INDEX `idx_match_home_team` ON `match`(`home_team_id`);

-- CreateIndex
CREATE INDEX `idx_match_away_team` ON `match`(`away_team_id`);

-- AddForeignKey
ALTER TABLE `match` ADD CONSTRAINT `match_home_team_id_fkey` FOREIGN KEY (`home_team_id`) REFERENCES `team_profile`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `match` ADD CONSTRAINT `match_away_team_id_fkey` FOREIGN KEY (`away_team_id`) REFERENCES `team_profile`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
