# Match module

This module serves public match browse data with pagination and simple filter composition.

## Quick reference

- Main files: `match.controller.ts`, `match.service.ts`, `dto/`

## Key concepts

- `findAll()` supports competition type, status, city, date range, and keyword filters.
- Results are ordered by `matchDate` and `matchTime` descending.
- Match data is not approval-gated the way player and team data is.
