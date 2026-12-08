# Player module

This module owns player profile lifecycle, draft persistence, browse queries, and review submission support.

## Quick reference

- Main files: `player.controller.ts`, `player.service.ts`, `dto/`
- Main dependencies: Prisma transaction support and shared pagination types

## Documentation

- `architecture.md` -- transactional writes, draft flow, approval filtering, and partial updates

## Key concepts

- Player writes are transaction-heavy because related tables must stay consistent.
- Public browse includes statuses 0/1/2 and hides only taken-down profiles (3).
- Owners can access their own taken-down records, but owner responses map internal status 3 to rejected (2), or pending (0) after resubmission, and omit `takedownReviewPending`. Only admin approval restores visibility.
- Profile review requires the existing profile fields except `idNumber`; real-name verification and its V badge remain independent of profile audit status.
- Submit/cancel review use conditional writes matching the status, resubmission flag and `updatedAt`. For taken-down profiles they toggle `takedownReviewPending` while retaining status 3 and the reason; ordinary submission/cancellation sets status 0/2 and clears the reason. Already-approved profiles cannot be cancelled.
- `idNumber` is encrypted at rest using AES-256-GCM (`server/src/common/utils/encryption.ts`). Decryption falls back gracefully for legacy plaintext values. *Updated: 2026-03-29*
- Player real-name verification calls Tencent Cloud FaceID `IdCardVerification` server-side. An atomic, expiring in-progress marker prevents duplicate paid calls. Success locks `realName`/`idNumber`, records the provider request ID and timestamp, and grants `isVerified` without changing `auditStatus`. *Updated: 2026-09-22*
- Service internals are split into `buildPlayerData()` (DTO → persistence transform) and `syncRelations()` (relation table writes) for clarity. *Updated: 2026-03-29*

- Browse accepts independent `hukouRegions` and `residenceRegions` JSON arrays of `{province, city?}` pairs. Pairs within each group are OR-ed and the groups are AND-ed before ranked pagination; empty/omitted groups mean nationwide, and municipality pairs query province only. Invalid JSON/shapes return 400. Residence queries also match legacy text beginning with the selected province and city (joined directly or by one space), only when both structured residence fields are null; existing structured fields remain authoritative. Province-only queries match the province prefix. No stored fields are inferred or backfilled.
- If neither new array is supplied, legacy `regions` plus `regionType=hukou|residence` (default hukou) remain supported, falling back to province/city/district when `regions` is omitted. Supplying either new array overrides all legacy regional parameters.

- profileScore preserves the original 100-point player formula and is refreshed after editable scalars/relations, admin edits and verified identity writes. Score-only updates retain updatedAt. Discovery uses the shared five-tier database pagination helper in a repeatable-read transaction; score writes read committed data to avoid stale relation snapshots.
- Relationship writes acquire the parent profile lock before reading/modifying relations; all score calculations, including backfill, lock that parent row. Relationship-only saves also advance updatedAt, while derived-cache-only changes preserve it.
