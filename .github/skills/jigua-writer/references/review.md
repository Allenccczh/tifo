# jigua-writer: review

Code review text — authoring a comment on someone else's diff, or replying to a
reviewer on my own PR. Smallest text that makes the change obvious. The reader
has the diff open; say only what it can't say.

## A. Authoring a review comment

Pick the lightest form that works.

| Situation | Form | Examples (real) |
|---|---|---|
| Obviously wrong / leftover | bare imperative or one word | `remove` · `Not used` · `typo` · `Revert this change if added by mistake` |
| Needs a specific change | imperative, name the change | `Use a meaningful name, such like "calculatePartitionPrefix"` · `Make e as innerException for the new exception.` · `Add [FromRoute] for this property` |
| Minor / optional | prefix `nit:` | `nit: shall we use relative path?` |
| Same issue seen before | `Same` / `Same here` (+ the fix) | `same, change to foreach` |
| Question the necessity | short question | `Is this required?` · `No need?` · `unused?` · `Where is this parameter used?` |
| Suggest a better approach | name the API/method, mark optional | `there is a method called findIndex()` · `this can be simplified to: var timerTask = Task.Delay(...); Just a suggestion` |
| Ask the author to do it | polite `Help to …` / `Could you …` | `Help to change this function with Get prefix` · `Could you help to add source link for the logic borrowed from Channel repo?` |

**Design-concern shape** (when it's more than a nit): observation, then concrete
fix, then reason. No hedging intro.

> Seems like this line retrieves all records but only wants to check if any whs
> partition id exists. Better to add `PartitionHelper.IsAny(prefix)` using
> `select top 1` to reduce the large read from CDS.

## B. Replying to a reviewer

The reviewer already knows their suggestion — confirm what was done, don't
re-teach. Default to one line.

| Intent | Form | Examples (real) |
|---|---|---|
| Accepted, done as-is | one word / one line | `Done` · `Fixed` · `added` · `removed` · `Sure` · `Good catch.` · `Good suggestion! Changed.` |
| Accepted, name what changed | `Fixed - <what>` | `Fixed - log message now includes the resource group name.` |
| Agree but later | defer + reason | `Will enhance in next PR` · `will create a PR to make both X and Y public` |
| Decline | `By design` / `I prefer` + one reason, often end `Won't fix` | `I prefer keep it` · `By design - null is a valid result now (override no-op or non-SF CSU), handled by the caller, not an error. Won't fix.` |
| Explain rationale | `Per my understand` / `Seems like` + reason | `Per my understand, this pipeline is auto-triggered by the Channel build …` |
| Non-trivial, with skips | what was done, then what was intentionally skipped, each with a reason | see KB entry's "enumerated-skip" example |

## Do / Don't

- **Do:** open with the verb, question, or outcome; one concern per comment; name
  the exact symbol/API/file; `nit:` anything optional.
- **Don't:** preamble or praise padding; restate the code/suggestion back; write
  an essay when the reason is one clause; emoji in serious threads; em dash;
  sign-off.

## Phrase bank

`remove` · `Not used` · `unused?` · `No need?` · `Same` · `nit:` · `typo` ·
`align` · `Is this required?` · `better to …` · `Just a suggestion` · `Help to …` ·
`Seems like …` · `Maybe we can …` · `Done` · `Fixed - <what>` · `Make sense` ·
`Good catch.` · `Will enhance in next PR` · `By design …` · `Won't fix` ·
`Per my understand …`
