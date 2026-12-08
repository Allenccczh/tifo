# Status-card module

This module serves enabled card-template data.

## Quick reference

- Main files: `status-card.controller.ts`, `status-card.service.ts`

## Key concepts

- `getTemplates()` returns only templates where `enabled` is true.
- Results are ordered by `sortOrder` ascending.
- This module is small but represents a distinct domain concept used by the app.