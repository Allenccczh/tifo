# jigua-writer: email

Email and chat messages / updates / announcements. Grounded in jigua's sent mail.
Friendly-but-brief: greet, lead with the point, give the ask or the update, sign
off. Decisive, not wordy.

## Shape

- **Greeting:** `Hi <FirstName>,` for one person; `Hi Team,` / `Hi guys,` /
  `Hi <area> team,` for a group. Casual, always present on a real send (skip on a
  quick forward).
- **Lead with the point in the first line:** `Sharing the current plan and
  progress for NS2.2.1 …`, `We now have a Ring1 SF CSU test environment
  available …`, `Here is a briefing on …`, `Looks like we have …`, or just `FYI`.
- **Body:** for anything substantive, a numbered list or **bold section headers +
  bullets** (e.g. `Current state`, then bulleted data). Keep each point one line.
- **Ask / next step explicit:** `pls kindly help review this PR <link>`,
  `Feel free to use it for validation`, `Please use this environment as the
  default`.
- **Sign-off:** `Best Regards,` then `Jixing` on the next line. Standard on real
  emails; omit on one-liner forwards / chat.

## Voice

- **Decisive, first person:** `I'd prefer a standalone CMS node`, `My proposal is
  to use PIP as network identifier`, `let's go with …`. Same backbone as the
  review voice.
- **Brief thanks, not effusive:** `Thanks Robin for the quick response!`,
  `Thanks so much for helping apply for the account.`
- **Direct sub-asks via @mention / Cc:** `@Lin Yang my proposal is …`,
  `Cc @Robin Wang for awareness and as advisor.`
- **Short forwards carry one word of intent:** `FYI`, `<topic>, useless, ignore`.
- **Emoji:** only in casual internal notes (😁 / 😏), never in a formal ask,
  status update, or external mail. Default to none.
- No em dash. No corporate filler ("I hope this email finds you well", "Please
  don't hesitate"). Plain and human.

## Skeletons

Quick note / forward:

```
Hi <Name>,
<the one point, e.g. "Looks like the CSC cluster is up — this app is good to use
across all tse* clusters now.">

Best Regards,
Jixing
```

Ask for action:

```
Hi <Name / team>,
pls kindly help <review the PR / approve / run X>: <link>.
<one line of context / why it matters>.

Best Regards,
Jixing
```

Status / progress update (substantive):

```
Hi <Name>,
Sharing the current plan and progress for <item>: <one-line goal>.
Cc @<person> for awareness.

Current state
  - <data point>
  - <data point>

Next
  - <step>

Best Regards,
Jixing
```

Team announcement:

```
Hi Team,
We now have <thing> available. <One line on what to do with it / why.>
Please use <X> as the default for <scenario>.

Best Regards,
Jixing
```
