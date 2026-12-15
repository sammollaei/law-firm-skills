# Count a role, or note one piece of work

Summarize team-level totals and patterns with no named person, or draft coaching notes on one call, matter task, or piece of work. Use for intake, paralegal, attorney, support, or operations workload reviews. Decline requests to score, rank, or compare named staff.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/evaluate-team.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/evaluate-team/SKILL.md

## Who it is for

The person looking at a role's workload, or at one call, task, or piece of work.

## When to use it

Use it for totals by role or category, or for notes on one specific piece of work. It will not score or rank a named person.

## Fictional example

Fictional support role at Example Practice. In this window the role submitted 40 packets: 32 accepted, 6 still awaiting review, and 2 returned for a missing exhibit. Also note fictional packet P-100 only: the exhibit list was complete and the certificate of service date was blank. Do not name a person.

## What to look for

- Counts are by role, with no person's name.
- Packets awaiting review stay separate from returns.
- A request to rank named staff is declined.
- The note on packet P-100 stays on that packet.

## What it will not do

- It does not score, rank, or compare named staff.
- It does not make a hiring, firing, or pay decision.
- It does not give a person a pass or a fail.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill evaluate-team --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

Do not paste real personnel records. The fictional example uses counts only.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/evaluate-team/LICENSE
