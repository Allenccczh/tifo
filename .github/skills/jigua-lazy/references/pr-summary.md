# jigua-lazy: pr-summary

Write the PR description for a principal engineer reading on limited time.
Maximally terse, scannable, honest. Carry **intent**, not the diff. No emoji, no
em dash. If a reviewer could read a line straight off the diff, cut it.

## Hard rules (priority order)

1. **Summary = ONE sentence.** What the PR does + why (the goal). If it fits in
   one sentence, use one. Merge "Why" into Summary when the motivation is a
   single clause; only keep a separate Why section when it needs real space.
2. **No em dash** (use comma, colon, or hyphen). Keeps the body ASCII-clean and
   paste-safe for ADO.
3. **No redundancy with Key Changes.** A detail enumerated below does not belong
   in the Summary. Summary carries only what + why.
4. **Carry intent, not code.** Drop what the diff already shows: exact param
   names/defaults, class/type enumerations, hardcoded thresholds. A param table
   that mirrors a config file is noise — say "parameterized to the App Service
   defaults" instead. Keep intent, non-obvious runtime behavior, and validation.
5. **Move deep mechanics to a PR comment**, not the description. The description
   is the pitch; the comment is the deep-dive.
6. **Cut filler qualifiers** and articles on proper artifact names ("in CSU
   Topology", not "in the CSU topology"). Every clause earns its place.
7. **Tables over long bullet lists** for Key Changes / Validation / mappings.
8. **No emoji anywhere.**

## Validation = real evidence only

The Validation section is proof the change was exercised. Allowed: a UT/local
integration scenario, a manual run, a regression/compat check, telemetry/log
verification. **Not** allowed: code review, `git diff --check`, partial/pending
CI, SDL-only checks, unrelated infra failures.

- **UT / local integration:** name the *scenario* added or extended, not the
  command or "N passed" (the pipeline already proves pass).
  - Good: "Extended `BuildInstanceAsync_WhenECommerceEnabled_…` to assert the
    emitted `CryptoCertLocation`."
- **E2E / external dependency not run:** mark pending and name the dependency
  ("E2E pending sidecar build with new bindings").
- If nothing meaningful ran, omit the section — don't pad it.

## Structure

Drop any section that doesn't carry weight. A one-line fix needs no Risk/Rollback
or Reviewer Notes; a docs-only change needs no Validation. Don't pad to fit a
template.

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

## Replying to review comments

Reply in my own voice: terse, plain, human. The reviewer already knows their
suggestion — confirm what was done, don't re-teach it.

- Default to one line: "Good tip, applied.", "Done in `eec519f7`.", "Fixed,
  thanks."
- No restating the suggestion back, no bullet-by-bullet walkthrough — the diff
  shows the how.
- Add 1–2 plain sentences only when I disagree, chose a different approach, or
  there's a non-obvious caveat. First person, no emoji, no sign-off.

## Good example (Summary, final form)

> Consume the RS override-config lists and structured identity-provider override
> in CSU Topology and emit them into the container RS/CRT/CPOS configs for App
> Service parity.

One sentence, no em dash, no Key-Changes overlap, no filler.

## Intent over code

Same change, two passes. The first restates the diff; the second carries intent.

| Restates code (cut) | Intent / non-obvious (keep) |
|---|---|
| Param table of names + defaults (already in the config file) | "every knob parameterized to the App Service defaults" |
| Scaling mechanism + metric-name enumeration | "one CPU-driven scaling policy" |
| Hardcoded parity numbers (`49/20, 10-min avg`) | "same signal, thresholds, and window" |
| Full aggregation walk-through in the body | moved to a PR comment |

Keep what the diff cannot tell you: the goal, the intentional deltas, and the
evidence they work.
