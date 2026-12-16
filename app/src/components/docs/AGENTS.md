# Shared components

This module group contains reusable UI used across browse, profile, chat, and common flows.

## Quick reference

- Filter system: `home-filter-bar/`, `filter-panel/`, `player-region-filter/`
- Complex shared editors: `career-editor/`, `image-uploader/`, `multi-picker/`
- Display components: `player-card/`, `team-card/`, `match-card/`, `chat-bubble/`
- `chat-message-row/` -- shared text/resume/status message row; own avatar is on the right and counterpart avatar on the left, with image preview and displayed-role verification badge.
- Brand loading: `brand-loading/` -- branded loading screen with animated spinner and customizable title/description
- Icon system: `icons/tifo-icons.tsx` -- custom SVG icon set (Sports Badge Style), replaces NutUI icons
- Navigation: `app-tabbar/` -- custom tab bar wrapping NutUI Tabbar with page routing
- Empty states: `tifo-empty/` -- branded empty-state component rendering the bundled tifo emblem (`@/assets/logo/tifo-icon-black.png`) as a low-opacity watermark
- Unified cards: `entity-card/` -- domain-agnostic card for player/team browse items with accent stripe and avatar
- `verified-avatar/` -- shared avatar wrapper, overlays a bundled 256px V icon at the bottom right when the displayed profile has `isVerified === true`. Team and agent identities use the blue disk / white V / white ring icon. Browse/detail/profile/chat pass the displayed identity, and avatar size controls badge scale.
- Login forms: `h5-login-form/` (H5 platform), `phone-login-form/` (WeChat Mini Program) -- phone+password authentication
- Region input: `region-picker/` -- province/city cascading picker backed by local region data
- `location-picker/` wraps the field's tap target. H5 uses the NutUI Cascader and local region data. WeChat uses the native Taro city-level Picker with WeChat-provided data. Custom clear options map back to empty stored values.
- Native municipality pickers display the city for legacy district values and save the city on confirmation.
- All discovery tabs use `player-region-filter/` for multi-select filtering. Team and agent profiles and jobs reuse it through `location-picker/coverage-picker` for a single city, whole province, municipality or nationwide choice. Nationwide is saved explicitly in forms and clears the active group in filters.

*Updated: 2026-03-29*

## Documentation

- `architecture.md` -- shared filter composition and boundaries for the more complex reusable components

## Key concepts

- The filter system is page-controlled but component-rendered.
- Complex editors are shared building blocks for profile-edit flows.
- `image-uploader` supports optional `removable` photo deletion via `onChange('')`; only the player poster-photo editor enables it, and its existing save action persists the change.
- Display components stay prop-driven and comparatively thin.
- Player browse cards show account activity beside the footer name: Beijing-today is 今日活跃, otherwise within 72 hours is 最近活跃; missing or older activity is hidden. The player browse API includes `user.lastActiveAt` for this display.
- Shared card styling lives in `src/styles/_card-mixins.scss` (warm gradient surface, shadow, press feedback). Browse cards such as `entity-card` consume this mixin.
