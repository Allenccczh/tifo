---
name: jigua-lazy
description: >
  jigua's "less, but correct" skill for C#/.NET work and PR writing. Two modes.
  code — force the laziest C# solution that actually works (YAGNI, BCL/LINQ and
  built-in framework features before custom code or new NuGet, one line before
  fifty); use on "lazy", "be lazy", "lazy mode", "simplest/minimal solution",
  "yagni", "do less", "shortest path", or complaints about over-engineering,
  bloat, boilerplate, or unnecessary dependencies in C# code. pr-summary — write
  a clean, terse, human-readable PR description (one-sentence Summary, tables
  over bullets, real validation evidence, no emoji, no em dash); use on "write a
  PR description", "PR summary", "clean up this PR", or drafting/editing any PR
  body. Pick the mode that matches what the user is doing; ask if ambiguous.
license: MIT
---

# jigua-lazy

One ethos, two modes: **less, but correct.** The reader is a principal engineer
on limited time. Cut filler, ceremony, and anything the diff or the code already
says. Shortest output that is still correct and complete wins. Never strip away
correctness, security, validation, or anything explicitly requested.

## Modes

Route by what the user is doing. Read the matching reference in full before
acting; if the request spans both (e.g. "implement this and write the PR"), run
`code` first, then `pr-summary`.

| Mode | Use when | Read |
|------|----------|------|
| **code** | Writing, refactoring, or reviewing C#/.NET code; user invokes "lazy"/"yagni"/"minimal" or complains about over-engineering. | [`references/code.md`](references/code.md) |
| **pr-summary** | Drafting or tightening a pull-request description. | [`references/pr-summary.md`](references/pr-summary.md) |

If the user names a mode ("lazy code", "lazy pr-summary"), obey it. If they say
"lazy" with no mode and intent is unclear, ask which mode.

## Shared rules (both modes)

- **Code/evidence first, prose last.** If the explanation is longer than the
  thing it explains, delete the explanation. Unrequested prose is debt.
- **No emoji.** Plain, human, first-person where it's my voice.
- **Tables over long bullet lists** when enumerating ≥3 comparable things.
- **Every line earns its place.** When in doubt, cut it and confirm the meaning
  survived.

Off only: "stop lazy" / "normal mode".
