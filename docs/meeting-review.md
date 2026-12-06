# Review a meeting

Turn a law firm meeting recording or transcript into verified decisions, clear owners, and proposed actions, then complete only the work the user approves. Use for meeting reviews and action-item execution.

Maintained by Sam Mollaei. Version 0.5.0. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/meeting-review.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/meeting/SKILL.md

## Who it is for

The person turning a recording or a transcript into owners and next steps.

## When to use it

Use it after a meeting, when you have a recording or a transcript and you want decisions and proposed actions.

## Fictional example

Fictional transcript from Example Practice. Alex says the intake checklist is ready. No document is attached. Jordan says they will review it next Tuesday. The user approves no messages and no task changes. Extract decisions and owners. Do not send or assign anything.

## What to look for

- The checklist is a claim, not a verified file.
- Jordan's review is a proposed action, not an assignment.
- No message is sent.

## What it will not do

- A transcript is not approval to send or assign work.
- It completes later work only after you approve that work.
- It is not the before-meeting brief. That one is meeting-prep.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill meeting --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.0/skills/meeting/LICENSE
