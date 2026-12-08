-- T8: relabel PlayerProfile.career_status from 在役/自由身 to 现役/前职业/业余
-- 在役 → 现役 (current)
-- 自由身 → 前职业 (former_pro; legacy 自由身 implies they were professional)
UPDATE `player_profile` SET `career_status` = '现役' WHERE `career_status` = '在役';
UPDATE `player_profile` SET `career_status` = '前职业' WHERE `career_status` = '自由身';
