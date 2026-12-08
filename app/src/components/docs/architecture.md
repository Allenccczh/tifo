# Shared components architecture

## Overview

The app keeps most reusable UI under `src/components/`, with the home filter system being the most state-sensitive cluster.

## Filter system

- `home-filter-bar/home-filter-bar.tsx` is a stateless summary and action row.
- `filter-panel/filter-panel.tsx` owns temporary local filter state while the popup is open, then confirms changes back to the page.
- `player-region-filter/player-region-filter.tsx` renders the shared province/city multi-select inside the filter panel.
- The actual filter schema, defaults, and option sections are defined in `src/pages/home/home-filtering.ts`.

## Component boundaries

- The home page owns authoritative filter state.
- Popups own temporary draft state so cancel and confirm remain local interactions.
- Card components render browse rows and delegate navigation to the page.
- `chat-bubble/` stays presentation-focused and receives already-shaped message data.

## Other complex shared components

- `career-editor/` supports structured career-history editing in profile flows.
- `image-uploader/` centralizes upload and preview behavior around file-service usage.
- `multi-picker/` supports reusable multi-select entry points for structured choice lists.
