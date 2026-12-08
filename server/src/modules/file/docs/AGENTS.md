# File module

This module validates uploads, writes files to disk, and records file metadata in the database.

## Quick reference

- Main files: `file.controller.ts`, `file.service.ts`

## Key concepts

- Only jpeg and png uploads are accepted.
- Maximum size comes from config with a 10 MB default.
- Successful uploads create a `fileRecord` and return a server-relative `/uploads/...` URL.