-- Re-widen id_number to fit AES-256-GCM ciphertext (hex-encoded ~92 chars for an 18-char plaintext).
-- A previous migration (20260316041152) accidentally narrowed it back to VARCHAR(18), which broke
-- patchMyProfile when users submitted a real ID number.
ALTER TABLE `player_profile` MODIFY `id_number` VARCHAR(128) NOT NULL;
