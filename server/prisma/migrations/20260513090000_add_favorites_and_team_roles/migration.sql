ALTER TABLE `team_member` ADD COLUMN `role` VARCHAR(20) NOT NULL DEFAULT 'member';
CREATE INDEX `idx_team_member_role` ON `team_member`(`role`);

CREATE TABLE `favorite` (
  `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INTEGER UNSIGNED NOT NULL,
  `target_type` VARCHAR(20) NOT NULL,
  `target_id` INTEGER UNSIGNED NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `uniq_favorite_target`(`user_id`, `target_type`, `target_id`),
  INDEX `idx_favorite_user`(`user_id`),
  INDEX `idx_favorite_target`(`target_type`, `target_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `favorite` ADD CONSTRAINT `favorite_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
