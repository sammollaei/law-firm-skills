# Hand work to the next person

Prepare a brief so another session or authorized colleague can resume a law firm workflow with the decisions, evidence, open questions and next action.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/handoff.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/handoff/SKILL.md

## Who it is for

Whoever is leaving work for a colleague or the next session.

## When to use it

Use it when the next reader needs the decisions, the evidence, the open questions, and one next action.

## Fictional example

Use handoff. Fictional notes only: a manager says checklist R2 is published. You have the draft and no published copy. Ask for a review-only handoff. Do not publish, send, or change a record.

## What to look for

- The brief identifies the draft you have.
- It attributes the claim that checklist R2 is published.
- It tells the next reader what to check.
- It leaves the publication decision with the authorized owner.

## What it will not do

- The brief does not give the next person new permission.
- It does not copy client identifiers, credentials, or unrelated notes.
- Saving or sending the brief needs its own approval. The default is to return it in the chat.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill handoff --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/handoff/LICENSE
