# NutUI integration

## Status

- Feature: implemented
- NutUI is now the baseline UI component library for the Taro app

## What shipped

- Root app setup was aligned with NutUI configuration and theming.
- Core browse, form, detail, and profile surfaces now rely on NutUI components rather than ad hoc native controls.
- The app uses a custom NutUI-based tabbar component instead of a native Mini Program tabBar.
- Shared UI patterns such as avatars, badges, popups, tabs, buttons, and search inputs are now consistent across the app.

## Implementation anchors

- App bootstrap and config: `app/src/app.ts`, `app/babel.config.js`
- Custom tabbar: `app/src/components/app-tabbar/app-tabbar.tsx`
- Shared browse and filter UI: `app/src/components/`
- Frontend architecture notes: `app/docs/architecture.md`

## Current role

This is no longer an active migration feature. It is part of the app's normal UI baseline.

## Related docs

- `../implementation.md`
- `../architecture.md`
- `../../app/docs/architecture.md`