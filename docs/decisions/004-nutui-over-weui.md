# ADR-004: NutUI over WeUI

**Status**: Accepted
**Date**: 2026-03

## Context

After migrating from native mini-programs to Taro + React, the WeUI component library (`weui-miniprogram`) was no longer compatible — it targets native WXML, not React JSX.

## Decision

Use **NutUI React Taro** (`@nutui/nutui-react-taro`) as the UI component library.

## Rationale

| Criterion | WeUI | NutUI React Taro |
|-----------|------|-----------------|
| React support | No — WXML only | Native React components |
| Taro integration | None | Official Taro recommendation |
| Component count | ~30 basic components | 70+ components (forms, pickers, overlays, layouts) |
| Theming | Limited CSS overrides | SCSS variables + CSS custom properties |
| Auto-import | Manual | `babel-plugin-import` for tree-shaking |

Key factors:

- NutUI is the Taro team's recommended React component library — best integration support.
- Rich component set covers TiFo's needs: `Form`, `Picker`, `Calendar`, `Dialog`, `Cell`, `Tabs`, `Input`, `TextArea`, `Switch`, `Rate`, etc.
- SCSS variable injection allows theming via `config/index.ts` `sassLoaderOption`.

## Alternatives considered

- **Ant Design Mobile**: Excellent React library, but no official Taro support — would require extensive compatibility patches.
- **Vant Weapp**: Popular but Vue/WXML-oriented, not React.
- **Custom components only**: Maximum control, but high effort to build form controls, pickers, and dialogs from scratch.

## Consequences

- Components auto-imported via `babel-plugin-import` — no manual style imports needed.
- NutUI selectors (`nut-*`) are excluded from Taro's `pxtransform` to avoid double-conversion.
- Theme customization via `src/styles/tifo-variables.scss` injected through Sass loader.
- Convention: prefer NutUI props and CSS variables over custom SCSS overrides.
