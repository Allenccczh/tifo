# jigua-writer: summary

PR / change descriptions for a principal engineer reading on limited time.
Maximally terse, scannable, honest. Carry **intent**, not the diff. Same rules as
`jigua-lazy` (`pr-summary`) and [`knowledge/people-process/pr-writing-style.md`](../../../../knowledge/people-process/pr-writing-style.md);
this is the self-contained version.

## Hard rules (priority order)

1. **Summary = ONE sentence.** What the PR does + why. Merge "Why" into Summary
   when the motivation is one clause; keep a separate Why only when it needs real
   space.
2. **No em dash** (comma, colon, or hyphen). Keeps the body ASCII-clean and
   paste-safe for ADO.
3. **No redundancy with Key Changes.** A detail enumerated below does not belong
   in the Summary.
4. **Carry intent, not code.** Drop what the diff shows: exact param
   names/defaults, type enumerations, hardcoded thresholds. A param table that
   mirrors a config file is noise — say "parameterized to the App Service
   defaults" instead. Keep intent, non-obvious runtime behavior, validation.
5. **Move deep mechanics to a PR comment**, not the description. Description is
   the pitch; the comment is the deep-dive.
6. **Cut filler qualifiers**; no article on proper artifact names ("in CSU
   Topology", not "in the CSU topology").
7. **Tables over long bullet lists** for Key Changes / Validation / mappings.
8. **No emoji.**

## Validation = real evidence only

Proof the change was exercised. Allowed: a UT / local integration scenario, a
manual run, a regression/compat check, telemetry/log verification. **Not**
allowed: code review, `git diff --check`, partial/pending CI, SDL-only checks.

- **UT / local integration:** name the *scenario* added or extended, not the
  command or "N passed".
  - Good: "Extended `BuildInstanceAsync_WhenECommerceEnabled_…` to assert the
    emitted `CryptoCertLocation`."
- **E2E / external dependency not run:** mark pending and name the dependency
  ("E2E pending sidecar build with new bindings").
- If nothing meaningful ran, omit the section — don't pad it.

## Structure

Drop any section that doesn't carry weight. A one-line fix needs no
Risk/Rollback; a docs-only change needs no Validation. Don't pad to fit.

```markdown
## Summary
<One sentence: what + why.>

## Key Changes
- **<area>**: <what changed, intent not mechanics>
- **<area>**: <what changed>

## Validation
- <scenario added/extended, or manual/telemetry evidence>
- <E2E pending — dependency, if applicable>

## Risk and Rollback   <!-- only for non-trivial changes -->
**Risk:** <what could regress>  **Rollback:** revert / disable <flag>.
```

## Good example (Summary, final form)

> Consume the RS override-config lists and structured identity-provider override
> in CSU Topology and emit them into the container RS/CRT/CPOS configs for App
> Service parity.

One sentence, no em dash, no Key-Changes overlap, no filler.

## Intent over code

| Restates code (cut) | Intent / non-obvious (keep) |
|---|---|
| Param table of names + defaults (already in the config file) | "every knob parameterized to the App Service defaults" |
| Scaling mechanism + metric-name enumeration | "one CPU-driven scaling policy" |
| Hardcoded parity numbers (`49/20, 10-min avg`) | "same signal, thresholds, and window" |
| Full aggregation walk-through in the body | moved to a PR comment |
