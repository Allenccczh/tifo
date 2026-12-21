UPDATE `ad_banner`
SET `image_url` = '/static/images/referral-home-starbucks.jpg'
WHERE (`link_type` = 'page' AND `link_value` = '/pages/common/referral/referral')
   OR `image_url` = '/static/images/referral-home.png';

INSERT INTO `ad_banner` (`image_url`, `link_type`, `link_value`, `sort_order`)
SELECT '/static/images/referral-home-starbucks.jpg', 'page', '/pages/common/referral/referral', 0
WHERE NOT EXISTS (
    SELECT 1 FROM `ad_banner`
    WHERE `link_type` = 'page' AND `link_value` = '/pages/common/referral/referral'
);
