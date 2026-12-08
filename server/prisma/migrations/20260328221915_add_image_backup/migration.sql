-- CreateTable
CREATE TABLE `image_backup` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `file_record_id` INTEGER UNSIGNED NOT NULL,
    `data` LONGBLOB NOT NULL,
    `mime_type` VARCHAR(20) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `image_backup_file_record_id_key`(`file_record_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `image_backup` ADD CONSTRAINT `image_backup_file_record_id_fkey` FOREIGN KEY (`file_record_id`) REFERENCES `file_record`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
