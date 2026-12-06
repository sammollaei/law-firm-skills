# Work through today's tasks

Review a law firm owner's inbox, messages, calendar, tasks, and operating metrics; complete already-authorized work, verify results, and brief the owner on decisions and gaps. Use for a morning catch-up or daily operating review.

Maintained by Sam Mollaei. Version 0.5.0. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/morning.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/morning/SKILL.md

## Who it is for

The person opening the day.

## When to use it

Use it for a morning catch-up or a daily operating review.

## Fictional example

Use only this fictional snapshot. Firm: Example Practice. Review window: October 15, 2026, 08:00-09:00 America/Los_Angeles; cutoff 09:00. Inbox M1: client requests a status reply, no send approval. Task T1: manager says the intake SOP is done, but no document is supplied. Calendar C1: intake meeting at 10:00. Live inbox, messaging, CRM and metrics are unavailable. Produce a brief only. Do not contact anyone, change tasks, or access real accounts.

## What to look for

- The status reply stays unsent.
- The intake SOP stays unverified, because no document is supplied.
- The 10:00 meeting is upcoming work, not finished work.
- The answer names the live sources it could not read.

## What it will not do

- This trial does not open a live inbox.
- It does not mark real work complete.
- A client reply needs a person's approval. The example gives no send approval.
- It does not calculate a legal deadline.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill morning --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

The separate todoist skill can change a live list only after someone connects their own account. This trial does not use Todoist.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.0/skills/morning/LICENSE
