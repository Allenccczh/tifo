INSERT INTO `ad_banner` (`image_url`, `link_type`, `link_value`, `sort_order`)
SELECT '/static/images/referral-home.png', 'page', '/pages/common/referral/referral', 0
WHERE NOT EXISTS (
    SELECT 1 FROM `ad_banner`
    WHERE `link_type` = 'page' AND `link_value` = '/pages/common/referral/referral'
);
