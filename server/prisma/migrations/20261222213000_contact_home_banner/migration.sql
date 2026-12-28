UPDATE `ad_banner`
SET `image_url` = '/static/images/contact-home-banner.jpg'
WHERE `link_type` = 'page' AND `link_value` = '/pages/common/contact/contact';

INSERT INTO `ad_banner` (`image_url`, `link_type`, `link_value`, `sort_order`)
SELECT '/static/images/contact-home-banner.jpg', 'page', '/pages/common/contact/contact', 1
WHERE NOT EXISTS (
    SELECT 1 FROM `ad_banner`
    WHERE `link_type` = 'page' AND `link_value` = '/pages/common/contact/contact'
);
