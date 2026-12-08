## Tasks

### Phase 1: Frontend Unified Filter Shell

**Status**: Completed
**Progress**: 7/7 tasks complete (100%)
**Phase Started**: 2026-03-15 19:38:44 UTC-07:00
**Phase Completed**: 2026-03-15 19:45:43 UTC-07:00

- [x] 1.0 Rebuild the home page filter architecture around a shared filter shell
  - **Relevant Documentation:**
    - `docs/features/home-filter-redesign/design.md` - Feature requirements, scope decisions, state model, and filter shell behavior
    - `docs/features/home-redesign/design.md` - Existing home page layout, card presentation, and match sub-tab behavior
    - `docs/features/home-virtuallist/design.md` - VirtualList layout constraints and scroll ownership rules
    - `docs/engineering/architecture.md` - Frontend page/component structure and browse flow context
    - `docs/engineering/implementation.md` - Existing implementation conventions for the Taro app
    - `AGENTS.md` - App architecture, NutUI conventions, and multi-platform constraints
    - `.github/copilot-instructions.md` - Project-specific Taro and NutUI working conventions
  - [x] 1.1 Finalize first-layer frontend scope and shared filter contracts
    - Freeze first-layer fields that will be truly implemented in UI and service params.
    - Explicitly downgrade optional enhanced filters that lack reliable backend fields: match province/district, player age/height/education, team size/active status.
    - Define the shared home tab state shape, region value shape, popup open/close model, and filter count summary rules.
    - **Started**: 2026-03-15 19:38:44 UTC-07:00
    - **Completed**: 2026-03-15 19:39:30 UTC-07:00
    - **Duration**: 00:00:46
  - **Parallel Group A** (after 1.1 completes):
    - [x] 1.2 Build the reusable top filter shell components
      - Create the new top condition bar component for region summary, region trigger, and filter trigger.
      - Build the region popup component with temporary state, clear/confirm actions, and support for the existing province/city dataset while reserving the third column structure.
      - Keep the visual direction aligned with the provided BOSS-style reference.
      - **Started**: 2026-03-15 19:39:30 UTC-07:00
      - **Completed**: 2026-03-15 19:41:32 UTC-07:00
      - **Duration**: 00:02:02
    - [x] 1.3 Rework the filter panel into a category-based popup
      - Replace the inline expand/collapse panel with a popup-based container.
      - Add left navigation + right option grid behavior.
      - Support per-tab field definitions for match, team, and player.
      - Reuse NutUI-first option rendering and existing dictionary services where available.
      - **Started**: 2026-03-15 19:39:30 UTC-07:00
      - **Completed**: 2026-03-15 19:41:32 UTC-07:00
      - **Duration**: 00:02:02
    - [x] 1.4 Extend frontend filter types and request parameter shapes
      - Update app-side types for player, team, and match filter params.
      - Add first-layer multi-value support where the backend will support it.
      - Add helper constants/config structures for tab-specific filter sections.
        - **Started**: 2026-03-15 19:39:30 UTC-07:00
        - **Completed**: 2026-03-15 19:42:19 UTC-07:00
        - **Duration**: 00:02:49
      - [x] 1.5 Integrate the new filter shell into the home page
    - Replace the shared `keyword` + `filters` model in `home.tsx` with per-tab isolated state.
    - Wire search, region confirm, and filter confirm to reload the current tab from page 1.
    - Preserve VirtualList layout and match secondary tabs.
    - Ensure the selected region and filter count summary are restored when switching tabs.
    - **Started**: 2026-03-15 19:41:32 UTC-07:00
    - **Completed**: 2026-03-15 19:44:20 UTC-07:00
    - **Duration**: 00:02:48
  - [x] 1.6 Create/update app component documentation
    - Create/update `app/docs/AGENTS.md`.
    - Create/update `app/docs/architecture.md`.
    - Create/update `app/docs/implementation.md`.
    - Create/update `app/docs/setup.md`.
    - Create/update `app/docs/testing.md`.
    - Document the new home filter shell, popup behavior, and state ownership.
    - **Started**: 2026-03-15 19:44:20 UTC-07:00
    - **Completed**: 2026-03-15 19:45:10 UTC-07:00
    - **Duration**: 00:00:50
  - [x] 1.7 Create phase completion summary
    - Create `docs/tasks/TASK-1.0-HOME-FRONTEND-UNIFIED-FILTER-SHELL-COMPLETION-SUMMARY.md`.
    - Include the implemented UI scope, downgraded items, key files changed, and verification steps.
    - **Started**: 2026-03-15 19:45:10 UTC-07:00
    - **Completed**: 2026-03-15 19:45:43 UTC-07:00
    - **Duration**: 00:00:33

### Phase 2: Backend Filter Support And End-to-End Wiring

  **Status**: Completed
  **Progress**: 7/7 tasks complete (100%)
  **Phase Started**: 2026-03-15 19:42:20 UTC-07:00
  **Phase Completed**: 2026-03-15 19:45:43 UTC-07:00

- [x] 2.0 Extend backend query support so the new UI filters execute real searches
  - **Relevant Documentation:**
    - `docs/features/home-filter-redesign/design.md` - Backend filter expansion goals and downgrade rules
    - `server/docs/architecture.md` - Public browse endpoint boundary and service-layer filtering conventions
    - `server/docs/implementation.md` - Existing NestJS implementation patterns for modules and DTOs
    - `server/docs/testing.md` - Server-side testing expectations and verification approach
    - `AGENTS.md` - Monorepo architecture and backend constraints
    - `.github/copilot-instructions.md` - Project-specific Taro and NutUI working conventions
  - [x] 2.1 Freeze first-layer backend support by field availability
    - Finalize the real first-layer backend fields that can be implemented without schema changes.
    - Confirm these first-layer additions:
      - Match: `city`, `dateFrom`, `dateTo`, `keyword`
      - Team: `district`, `registrationTypes`, `competitions`
      - Player: `district`, `positionIds`, `matchTypes`, `availabilityTypes`
    - Explicitly leave enhanced fields out of scope when no reliable schema field exists.
    - **Started**: 2026-03-15 19:42:20 UTC-07:00
    - **Completed**: 2026-03-15 19:42:48 UTC-07:00
    - **Duration**: 00:00:28
  - **Parallel Group A** (after 2.1 completes):
    - [x] 2.2 Update DTOs, controllers, and service query builders for player and team filters
      - Extend DTO validation to accept first-layer multi-value and district filters.
      - Update service query composition for arrays and district filtering.
      - Preserve existing public browse behavior and approval rules.
      - **Started**: 2026-03-15 19:42:48 UTC-07:00
      - **Completed**: 2026-03-15 19:44:02 UTC-07:00
      - **Duration**: 00:01:14
    - [x] 2.3 Extend match filtering support
      - Introduce a match filter DTO instead of controller-level loose query parsing.
      - Add `city`, `dateFrom`, `dateTo`, and `keyword` filtering.
      - Keep pagination and ordering behavior stable.
      - **Started**: 2026-03-15 19:42:48 UTC-07:00
      - **Completed**: 2026-03-15 19:44:02 UTC-07:00
      - **Duration**: 00:01:14
    - [x] 2.4 Update app-side service calls and home integration for the new backend params
      - Ensure the frontend sends the new first-layer filter params correctly.
      - Reconcile plural multi-value fields with the backend DTO names.
      - Remove any UI option that does not map to a real first-layer backend field.
        - **Started**: 2026-03-15 19:42:48 UTC-07:00
        - **Completed**: 2026-03-15 19:44:20 UTC-07:00
        - **Duration**: 00:01:32
      - [x] 2.5 Run end-to-end verification and adjust design/task docs for implemented scope
    - Validate app build and backend build after the query changes.
    - Update the feature design if the implemented first layer differs from the draft wording.
    - Update `tasks.md` progress and completion metadata as work finishes.
    - **Started**: 2026-03-15 19:44:20 UTC-07:00
    - **Completed**: 2026-03-15 19:45:10 UTC-07:00
    - **Duration**: 00:00:50
  - [x] 2.6 Create/update server documentation
    - Update `server/docs/architecture.md`.
    - Update `server/docs/implementation.md`.
    - Update `server/docs/setup.md` if any new query behavior or validation needs calling out.
    - Update `server/docs/testing.md` with verification coverage for browse filters.
    - Update `server/docs/AGENTS.md` if routing or filter contracts materially changed.
    - **Started**: 2026-03-15 19:45:10 UTC-07:00
    - **Completed**: 2026-03-15 19:45:30 UTC-07:00
    - **Duration**: 00:00:20
  - [x] 2.7 Create phase completion summary
    - Create `docs/tasks/TASK-2.0-HOME-BACKEND-FILTER-SUPPORT-COMPLETION-SUMMARY.md`.
    - Include the supported first-layer filter fields, downgraded enhancements, key files changed, and validation results.
    - **Started**: 2026-03-15 19:45:30 UTC-07:00
    - **Completed**: 2026-03-15 19:45:43 UTC-07:00
    - **Duration**: 00:00:13