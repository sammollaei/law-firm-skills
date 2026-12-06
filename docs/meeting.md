# Prepare for a meeting

Prepare a short law firm meeting brief from the agenda, prior decisions, current commitments, and verified numbers. Identify up to three decisions to obtain without sending messages or changing business systems.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/meeting.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/meeting-prep/SKILL.md

## Who it is for

The person who will be in the room.

## When to use it

Use it before a meeting, when you want a short brief of decisions, commitments, and missing proof.

## Fictional example

Use meeting-prep for a fictional Example Practice intake meeting tomorrow at 10:00 UTC. Prior notes: Alex promised an intake checklist. Latest message: Alex says it is ready, but no document is supplied. Agenda: decide who will review it. No calendar or mailbox tools are available. Brief only; do not save or send.

## What to look for

- The brief proposes who will review the checklist.
- The checklist stays labeled as claimed, because no document is supplied.
- The time stays at 10:00 UTC, the zone that was supplied.
- No task, message, draft, or calendar item is created.

## What it will not do

- It does not send messages or change a calendar.
- It does not turn a claim into proof.
- It is not the after-meeting workflow. That one is the meeting skill.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill meeting-prep --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/meeting-prep/LICENSE
