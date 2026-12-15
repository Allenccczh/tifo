# File module

This module validates uploads, writes files to disk, and records file metadata in the database.

## Quick reference

- Main files: `file.controller.ts`, `file.service.ts`

## Key concepts

- JPEG, PNG, WebP and GIF uploads are accepted.
- Maximum size comes from config with a 10 MB default.
- Public uploads create a `fileRecord` and its image backup in one atomic nested write, then return a server-relative `/uploads/...` URL. Private agent proofs use separate storage.
