# ADR-003: Prisma over TypeORM

**Status**: Accepted
**Date**: 2026-03

## Context

The NestJS backend needed an ORM for MySQL. The two leading options in the NestJS ecosystem are TypeORM and Prisma.

## Decision

Use **Prisma** as the ORM with a declarative `schema.prisma` file.

## Rationale

| Criterion | TypeORM | Prisma |
|-----------|---------|--------|
| Schema definition | Decorators on entity classes | Declarative `.prisma` file |
| Migration safety | `synchronize: true` can drop data | Explicit `prisma migrate dev` with review |
| Type inference | Partial — relations need manual typing | Full — generated client infers all queries |
| JSON field support | Manual parsing | Native `Json` type with typed access |
| Schema ↔ docs alignment | Entity classes diverge from docs | `schema.prisma` maps directly to `docs/schema/*.json` |

Key factors:

- The project's data model was designed as JSON schemas first (`docs/schema/*.json`). Prisma's declarative schema maps 1:1 to those definitions.
- `prisma migrate` is safer than TypeORM's `synchronize` for a production app handling user data.
- Generated Prisma client gives full type safety on queries without manual DTO ↔ entity mapping.

## Alternatives considered

- **TypeORM**: More established in NestJS ecosystem, but decorator-based entities would diverge from the JSON schema source of truth.
- **Knex.js**: Query builder only — would require manual model layer and migration tooling.
- **Drizzle**: Lightweight and type-safe, but less mature ecosystem at the time of decision.

## Consequences

- Schema lives in `server/prisma/schema.prisma` — single source of truth for database structure.
- Prisma Client is regenerated on schema changes via `pnpm run db:generate`.
- MySQL JSON fields return as strings — a `parseJsonArray()` helper is used app-wide (documented in `docs/engineering/implementation.md`).
- Prisma Studio (`pnpm run db:studio`) provides a free admin UI for data inspection.
