# Football Green Theme Customization

**Feature:** Rebrand NutUI default theme from red to football-themed grass green  
**Last Updated:** 2026-03-15

## 1. Introduction

TiFo (踢否) is a football/soccer networking app. The current NutUI theme uses the default red (`#ff0f23`) as the primary color, which doesn't match the football identity. This feature replaces the primary color palette with a grass-green scheme and fixes the broken theme infrastructure so customizations actually take effect.

## 2. Goals

1. Replace the primary color from red to grass green across all NutUI components
2. Fix the `!default` ordering issue so `tifo-variables.scss` overrides actually apply
3. Fix the broken H5 theme path in `config/index.ts`
4. Replace hardcoded brand colors in page SCSS files with theme variables
5. Maintain all semantic colors (danger = red, warning = amber, success = green, info = blue)

## 3. Color Palette

### Primary — Grass Green

| Token | Value | Usage |
|-------|-------|-------|
| `$color-primary` | `#3BA55D` | Buttons, links, active states |
| `$color-primary-stop-1` | `#4EB86E` | Gradient start (lighter) |
| `$color-primary-stop-2` | `#3BA55D` | Gradient end |
| `$color-primary-pressed` | `#2D8A4E` | Pressed/active state (darker) |
| `$color-primary-disabled` | `#c2c4cc` | Disabled state (neutral gray, unchanged) |
| `$color-primary-disabled-special` | `#A8DFB8` | Disabled with brand hint |
| `$color-primary-light-pressed` | `#E8F5E9` | Light background pressed |
| `$color-primary-icon` | `#43B868` | Icon tint |
| `$color-primary-icon-disabled` | `#dadce0` | Disabled icon (neutral, unchanged) |
| `$color-primary-specialdisabled` | `#A8DFB8` | Special disabled |

### Semantic Colors — No Change

- **Danger:** stays `#ff0f23` (red) — errors, destructive actions
- **Warning:** stays `#ffbf00` (amber) — caution states
- **Success:** stays `#00d900` (green) — success feedback
- **Info:** stays `#0073ff` (blue) — informational

### Neutrals — No Change

Background, text, border colors remain as NutUI defaults.

## 4. Functional Requirements

1. **FR-1:** Remove `!default` flags from primary color variables in `tifo-variables.scss` so they override NutUI defaults
2. **FR-2:** Update all primary color hex values to the grass green palette
3. **FR-3:** Fix `config/index.ts` `sass.data` to import custom variables **after** NutUI defaults (or remove `!default` so order doesn't matter)
4. **FR-4:** Fix H5 `webpackChain` to reference the correct `src/styles/tifo-variables.scss` path
5. **FR-5:** Replace hardcoded `#43b89c` in `profile.scss` with `$color-primary` variable
6. **FR-6:** Replace hardcoded `#fa2c19` in `form.scss` with `$color-primary` variable

## 5. Non-Goals

- Dark mode theming
- ConfigProvider runtime theme switching
- Changing font family, spacing, or radius tokens
- Redesigning page layouts

## 6. Technical Considerations

- `sass.resource` in Taro config prepends the file to every SCSS compilation unit — variables defined there (without `!default`) will override NutUI's `!default` values
- The `sass.data` line imports NutUI's base variables so all SCSS files can reference them
- Both mini and H5 builds must be covered

## 7. Files to Modify

| File | Change |
|------|--------|
| `src/styles/tifo-variables.scss` | Update primary palette colors, remove `!default` on overridden vars |
| `config/index.ts` | Fix H5 theme path |
| `src/pages/profile/profile.scss` | Use `$color-primary` instead of hardcoded `#43b89c` |
| `src/pages/player/form/form.scss` | Use `$color-primary` instead of hardcoded `#fa2c19` |
