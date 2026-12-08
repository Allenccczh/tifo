-- CreateTable
CREATE TABLE `user` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `openid` VARCHAR(64) NOT NULL,
    `unionid` VARCHAR(64) NULL,
    `phone` VARCHAR(20) NULL,
    `user_type` TINYINT NOT NULL DEFAULT 0,
    `nickname` VARCHAR(50) NULL,
    `avatar_url` VARCHAR(500) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_openid_key`(`openid`),
    UNIQUE INDEX `user_unionid_key`(`unionid`),
    INDEX `idx_user_phone`(`phone`),
    INDEX `idx_user_user_type`(`user_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `player_profile` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `real_name` VARCHAR(50) NOT NULL,
    `nationality` VARCHAR(50) NOT NULL,
    `id_number` VARCHAR(30) NOT NULL,
    `gender` TINYINT NOT NULL,
    `birth_date` DATE NOT NULL,
    `height` SMALLINT UNSIGNED NOT NULL,
    `weight` SMALLINT UNSIGNED NOT NULL,
    `preferred_foot` VARCHAR(10) NOT NULL,
    `hukou_province` VARCHAR(30) NOT NULL,
    `hukou_city` VARCHAR(30) NULL,
    `hukou_district` VARCHAR(30) NULL,
    `hukou_street` VARCHAR(50) NULL,
    `current_locations` JSON NULL,
    `education_status` VARCHAR(20) NULL,
    `education_detail` VARCHAR(200) NULL,
    `social_insurance` VARCHAR(10) NULL,
    `insurance_location` VARCHAR(100) NULL,
    `property_locations` JSON NULL,
    `match_types` JSON NOT NULL,
    `career_status` VARCHAR(20) NULL,
    `last_contract_end` DATE NULL,
    `contract_proof_url` VARCHAR(500) NULL,
    `played_last_year` BOOLEAN NULL,
    `latest_team` VARCHAR(100) NULL,
    `national_team_exp` JSON NULL,
    `pro_leagues` JSON NULL,
    `pro_highlights` TEXT NULL,
    `amateur_highlights` TEXT NULL,
    `campus_highlights` TEXT NULL,
    `availability_types` JSON NULL,
    `social_qr_url` VARCHAR(500) NULL,
    `audit_status` TINYINT NOT NULL DEFAULT 0,
    `reject_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `player_profile_user_id_key`(`user_id`),
    INDEX `idx_player_career_status`(`career_status`),
    INDEX `idx_player_audit_status`(`audit_status`),
    INDEX `idx_player_nationality`(`nationality`),
    INDEX `idx_player_birth_date`(`birth_date`),
    INDEX `idx_player_hukou_province`(`hukou_province`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `player_career` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `player_id` INTEGER UNSIGNED NOT NULL,
    `category` VARCHAR(20) NOT NULL,
    `team_name` VARCHAR(100) NOT NULL,
    `start_date` DATE NULL,
    `end_date` DATE NULL,
    `appearances` SMALLINT UNSIGNED NULL,
    `honors` TEXT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_career_player`(`player_id`),
    INDEX `idx_career_category`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `player_position_relation` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `player_id` INTEGER UNSIGNED NOT NULL,
    `position_id` INTEGER UNSIGNED NOT NULL,

    UNIQUE INDEX `uk_player_position`(`player_id`, `position_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `player_tactical_role_relation` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `player_id` INTEGER UNSIGNED NOT NULL,
    `tactical_role_id` INTEGER UNSIGNED NOT NULL,

    UNIQUE INDEX `uk_player_tactical`(`player_id`, `tactical_role_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `team_profile` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `team_name` VARCHAR(100) NOT NULL,
    `team_short_name` VARCHAR(50) NULL,
    `former_names` JSON NULL,
    `logo_url` VARCHAR(500) NULL,
    `founded_year` SMALLINT UNSIGNED NULL,
    `home_stadium` VARCHAR(200) NULL,
    `location_province` VARCHAR(30) NOT NULL,
    `location_city` VARCHAR(30) NULL,
    `location_district` VARCHAR(30) NULL,
    `location_street` VARCHAR(50) NULL,
    `registration_types` JSON NOT NULL,
    `has_business_entity` BOOLEAN NULL,
    `business_license_url` VARCHAR(500) NULL,
    `competitions` JSON NOT NULL,
    `description` TEXT NULL,
    `social_qr_url` VARCHAR(500) NULL,
    `gallery_urls` JSON NULL,
    `audit_status` TINYINT NOT NULL DEFAULT 0,
    `reject_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `team_profile_user_id_key`(`user_id`),
    INDEX `idx_team_audit_status`(`audit_status`),
    INDEX `idx_team_location_province`(`location_province`),
    INDEX `idx_team_has_business`(`has_business_entity`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `position` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(30) NOT NULL,
    `abbreviation` VARCHAR(10) NOT NULL,
    `full_name_en` VARCHAR(50) NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `uk_position_abbr`(`abbreviation`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tactical_role` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(30) NOT NULL,
    `group_name` VARCHAR(20) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `idx_tactical_group`(`group_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_category` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(20) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `competition` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `type` VARCHAR(10) NOT NULL,
    `level` VARCHAR(20) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `idx_competition_type`(`type`),
    INDEX `idx_competition_level`(`level`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `card_template` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `config_json` JSON NOT NULL,
    `preview_url` VARCHAR(500) NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `file_record` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `file_url` VARCHAR(500) NOT NULL,
    `file_type` VARCHAR(20) NULL,
    `file_size` INTEGER UNSIGNED NULL,
    `purpose` VARCHAR(50) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_file_user`(`user_id`),
    INDEX `idx_file_purpose`(`purpose`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_log` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `operator_id` INTEGER UNSIGNED NOT NULL,
    `target_type` VARCHAR(20) NOT NULL,
    `target_id` INTEGER UNSIGNED NOT NULL,
    `action` VARCHAR(20) NOT NULL,
    `reason` TEXT NULL,
    `before_data` JSON NULL,
    `after_data` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_audit_operator`(`operator_id`),
    INDEX `idx_audit_target`(`target_type`, `target_id`),
    INDEX `idx_audit_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `admin_permission` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `permission` VARCHAR(50) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_admin_perm`(`user_id`, `permission`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_role_relation` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `role_category_id` INTEGER UNSIGNED NOT NULL,

    UNIQUE INDEX `uk_user_role`(`user_id`, `role_category_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `player_profile` ADD CONSTRAINT `player_profile_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `player_career` ADD CONSTRAINT `player_career_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `player_profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `player_position_relation` ADD CONSTRAINT `player_position_relation_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `player_profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `player_position_relation` ADD CONSTRAINT `player_position_relation_position_id_fkey` FOREIGN KEY (`position_id`) REFERENCES `position`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `player_tactical_role_relation` ADD CONSTRAINT `player_tactical_role_relation_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `player_profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `player_tactical_role_relation` ADD CONSTRAINT `player_tactical_role_relation_tactical_role_id_fkey` FOREIGN KEY (`tactical_role_id`) REFERENCES `tactical_role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `team_profile` ADD CONSTRAINT `team_profile_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `file_record` ADD CONSTRAINT `file_record_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `admin_permission` ADD CONSTRAINT `admin_permission_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_role_relation` ADD CONSTRAINT `user_role_relation_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_role_relation` ADD CONSTRAINT `user_role_relation_role_category_id_fkey` FOREIGN KEY (`role_category_id`) REFERENCES `role_category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
