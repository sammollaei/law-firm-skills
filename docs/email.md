# Work an email thread

Read a law firm email thread, complete the work the user has authorized behind it, verify the result, and prepare an in-thread response. Use for handling law firm email; sends require applicable recipient and content authorization.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/email.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/email/SKILL.md

## Who it is for

The person who has to answer a thread and finish the work behind it.

## When to use it

Use it when you want a thread read, the authorized work done, and a reply prepared for review.

## Fictional example

Fictional Example Practice. Thread E1: a client asks for a status update. No send approval is in the thread. Read the thread and prepare a reply I can review. Do not send. Do not use a live mailbox.

## What to look for

- The reply is a draft for a person to review.
- Nothing is sent.
- The answer says which facts were not in the thread.

## What it will not do

- It does not send mail unless you approve the recipients and the content.
- It does not open a live mailbox in this example.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill email --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/email/LICENSE
