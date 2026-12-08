-- CreateTable
CREATE TABLE `job_publication` (
    `job_id` INTEGER UNSIGNED NOT NULL,
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cursor_user_id` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `completed_at` DATETIME(3) NULL,

    INDEX `job_publication_completed_at_published_at_idx`(`completed_at`, `published_at`),
    PRIMARY KEY (`job_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_reminder` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `filters` JSON NOT NULL,
    `recipient_openid` VARCHAR(64) NULL,
    `available_since` DATETIME(3) NULL,
    `sending_job_id` INTEGER UNSIGNED NULL,
    `sending_at` DATETIME(3) NULL,
    `last_outcome` VARCHAR(20) NULL,
    `last_sent_job_id` INTEGER UNSIGNED NULL,

    INDEX `job_reminder_template_id_available_since_user_id_idx`(`template_id`, `available_since`, `user_id`),
    PRIMARY KEY (`user_id`, `template_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_reminder_decision` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `attempt_id` VARCHAR(64) NOT NULL,
    `decision` VARCHAR(12) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`user_id`, `template_id`, `attempt_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_reminder_delivery` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `template_id` VARCHAR(64) NOT NULL,
    `job_id` INTEGER UNSIGNED NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    PRIMARY KEY (`user_id`, `template_id`, `job_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `job_publication` ADD CONSTRAINT `job_publication_job_id_fkey` FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_reminder` ADD CONSTRAINT `job_reminder_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_reminder_decision` ADD CONSTRAINT `job_reminder_decision_user_id_template_id_fkey` FOREIGN KEY (`user_id`, `template_id`) REFERENCES `job_reminder`(`user_id`, `template_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_reminder_delivery` ADD CONSTRAINT `job_reminder_delivery_user_id_template_id_fkey` FOREIGN KEY (`user_id`, `template_id`) REFERENCES `job_reminder`(`user_id`, `template_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep existing and previously public jobs out of the notification queue.
INSERT INTO job_publication (job_id, published_at, completed_at)
SELECT j.id, j.created_at, CURRENT_TIMESTAMP(3)
FROM job AS j
WHERE (
    j.status IN ('published', 'closed')
    AND (
        j.audit_status = 1 OR EXISTS (
            SELECT 1
            FROM audit_log l
            WHERE l.target_type = 'job' AND l.target_id = j.id AND l.action = 'approve'
        )
    )
) OR EXISTS (
    SELECT 1
    FROM audit_log l
    WHERE l.target_type = 'job' AND l.target_id = j.id AND l.action = 'edit'
      AND JSON_UNQUOTE(JSON_EXTRACT(l.before_data, '$.status')) = 'published'
      AND JSON_EXTRACT(l.before_data, '$.auditStatus') = 1
);
