# ADR-001: Taro over native WeChat Mini Program

**Status**: Accepted
**Date**: 2026-03

## Context

The original TiFo app (`cuji_claw`) was built with native WeChat Mini Program APIs, WeUI, MobX, and WXSS. As the codebase grew, several pain points emerged:

- No unit test story — native mini-programs lack a standard test runner integration.
- Logic reuse required complex `Behavior` patterns instead of hooks or components.
- Skyline rendering engine introduced compatibility issues with no clear fix path.
- Single-platform lock-in — no path to H5 without a full rewrite.

## Decision

Migrate to **Taro 4 + React + TypeScript**, targeting WeChat Mini Program as primary and H5 as secondary.

## Rationale

| Criterion | Native | Taro 4 |
|-----------|--------|--------|
| Unit testing | No standard solution | Vitest / Jest out of the box |
| Component model | Page + Component + Behavior | React function components + hooks |
| Styling | WXSS (no nesting, no variables) | SCSS with variables, nesting, modules |
| Cross-platform | WeChat only | weapp, H5, and others via single codebase |
| Renderer | Skyline (unstable) / WebView | WebView only — bypasses Skyline issues |
| Ecosystem | WeUI (limited) | NutUI (richer component library) |

## Alternatives considered

- **uni-app**: Vue-based, strong community, but the team has React expertise.
- **Remax**: React-based but less mature ecosystem and slower release cadence than Taro.
- **Stay native**: Would require building a custom test harness and accepting platform lock-in.

## Consequences

- Server code (`server/`) required zero changes — API contract is unchanged.
- All WXML templates were rewritten as JSX; `wx.*` calls became `Taro.*`.
- Build tooling switched to Webpack 5 via `@tarojs/webpack5-runner`.
- Migration tracking documented in `docs/engineering/migration.md`.
