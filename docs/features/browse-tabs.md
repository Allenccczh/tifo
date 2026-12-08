# Browse tabs

## Status

- Feature: proposed only
- Current app behavior keeps browse inside the unified home surface rather than separate team and player bottom tabs

## Preserved decision context

- The proposal aimed to split browse into dedicated team and player tabs for clearer discovery.
- The current app instead keeps a single browse entry at `app/src/pages/home/home.tsx` and routes bottom navigation through `app/src/components/app-tabbar/app-tabbar.tsx`.
- If this idea is revisited, it should be evaluated against the current Taro routes and shared browse-shell docs rather than the removed native Mini Program structure.

## Implementation anchors for future revisit

- Unified browse surface: `app/src/pages/home/home.tsx`
- Page-group overview: `app/src/pages/docs/architecture.md`
- Shared component boundaries: `app/src/components/docs/architecture.md`
- Current tabbar implementation: `app/src/components/app-tabbar/app-tabbar.tsx`

## Related docs

- `../features.md`
- `../architecture.md`
- `../../app/docs/architecture.md`
- `../../app/src/pages/home/docs/architecture.md`