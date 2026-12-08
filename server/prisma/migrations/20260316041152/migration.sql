/*
  Warnings:

  - You are about to alter the column `id_number` on the `player_profile` table. The data in that column could be lost. The data in that column will be cast from `VarChar(128)` to `VarChar(18)`.

*/
-- AlterTable
ALTER TABLE `player_profile` MODIFY `id_number` VARCHAR(18) NOT NULL;
