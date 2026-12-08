# Admin module architecture

## Overview

The admin module is the moderation layer for player and team profile review.

## Query flow

- `getPlayers()` and `getTeams()` paginate moderation lists and can filter by audit status.
- Detail queries hydrate related user and profile metadata so reviewers can inspect submissions fully.

## Audit behavior

- `editPlayer()` and `editTeam()` update the target profile and then write an `auditLog` entry with before and after payloads.
- `auditPlayer()` and `auditTeam()` map `approve` to `auditStatus = 1` and `reject` to `auditStatus = 2`.
- Reject actions require a reason and persist that reason both on the profile and in the audit log.
- Team V remains admin-controlled. Player V and verified identity fields are read-only here and can only be created by the player identity-verification flow.
- Player edit payloads use an explicit field allowlist; admin list responses and audit snapshots exclude ID numbers, provider request IDs, attempt counters, and in-progress state.

## Dependencies

- Moderation acts directly on `playerProfile` and `teamProfile` records.
- The module is therefore coupled to the same audit-status lifecycle enforced by player and team writes.
