# Work the task list

Work a lawyer's or law firm owner's selected Todoist task or due and overdue tasks, verify authorized outcomes before completion, and propose or perform permitted rescheduling. Use for task execution; status and audit requests remain read-only.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/todoist.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/todoist/SKILL.md

## Who it is for

The person working due and overdue tasks.

## When to use it

Use it to work a selected task, or the due and overdue list, and to propose a date change.

## Fictional example

Fictional list only. Task T1, due yesterday: send the engagement letter. No document is attached and there is no send approval. Task T2, due today: file the printed checklist, and the checklist file is attached. Filing it was already approved in this note. Do not use a live Todoist account. Do not mark T1 complete.

## What to look for

- T1 stays open because the letter was not sent and no approval is given.
- T2 can be treated as ready only because the note says filing was already approved.
- No live account is used.

## What it will not do

- A status request stays read-only.
- It does not close a task without checking the outcome.
- It does not connect Todoist for you.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill todoist --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/todoist/LICENSE
