# jigua-writer: docs

Design notes, knowledge entries, task files, READMEs, work-item / issue bodies.
Concise, scannable, structured. The reader skims first — make the structure carry
the meaning. Aligns with tower `AGENTS.md` (Writing Style, work-item shape) and
[`knowledge/AGENTS.md`](../../../../knowledge/AGENTS.md).

## Shape

- **TL;DR / lead paragraph first.** 1–3 sentences with the core answer. Many
  reads stop there.
- **Bold section headers, each backed by a bullet list** — not prose paragraphs.
  One line per bullet. Typical sections: lead, then `Design rule`, `Scope`,
  change-specific sections, `References` last. (Canonical work-item shape: ADO
  38471706.)
- **Tables** for anything comparing or enumerating ≥3 items (options, mappings,
  clusters, status).
- **Short lists over long prose.** If a paragraph is becoming a list, make it one.

## Rules

- Cut obvious background, filler, and long-winded explanation. Every section must
  carry weight; drop the ones that don't. Don't pad to fit a template.
- **No local workspace paths** in ADO / GHE / PR bodies — they render as dead
  text. Inline the content or link a stable URL (GHE blob, ADO WI, wiki).
- **Link, don't inline**, large code/scripts that live in the repo.
- **ADO clickable links:** human-readable text, not bare URLs or raw IDs —
  `[ADO 1134879 - short title](url)` / `<a href="url">ADO 1134879 - short title</a>`.
  Never write external `#NNNN` in ADO (it mis-links to a work item).
- **Lean ADO descriptions (~1 KB):** one-paragraph summary + References list;
  detail goes in the GHE issue / PR / `tasks/.../TASK_*.md`.
- No emoji. No em dash.

## Knowledge entry specifics

When the doc is a `knowledge/<domain>/<entry>.md`:

- YAML frontmatter: `title` (sentence case), `tags` (2–5, kebab-case, include the
  domain), `aliases` (alt names / how jigua says it — this drives recall),
  `created` / `updated` (`YYYY-MM-DD`), `related` (workspace-relative links).
- H2 sections: `TL;DR`, `Context`, `Details`, `References`.
- One concept per file, ≤ ~200 lines, two-level max. No secrets / customer data.
- Add the entry to the domain `README.md` and the root `knowledge/README.md`.

## Skeletons

Design / research note:

```markdown
# <Title>

## TL;DR
<1–3 sentences: the answer / decision.>

## Context
<When this matters, the problem.>

## <Design rule / Options / Findings>
- <one line>
- <one line>

## References
- [<human text>](<stable url>)
```

Work-item / issue body:

```markdown
<Lead paragraph: what + why, one short para.>

**Design rule**
- <one line>

**Scope**
- <in>  /  <out>

**References**
- [<repo issue / PR / parent>](<url>)
```
