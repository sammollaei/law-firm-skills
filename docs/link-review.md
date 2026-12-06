# Decide if a link is worth time

Evaluate articles, posts, repositories, tools, and other links against a law firm's goals and existing workflows. Recommend applying, scheduling, saving, skipping, or treating the source as unverified; use when the user asks whether a resource is worth their time.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/link-review.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/link-review/SKILL.md

## Who it is for

A lawyer or law firm owner sorting articles, posts, tools, and repositories.

## When to use it

Use it when you want a link marked apply, schedule, save, skip, or unverified.

## Fictional example

Fictional link note: an article says a form tool cuts intake time in half. Example Practice has not measured its intake time. Recommend apply, schedule, save, skip, or unverified. Do not install the tool.

## What to look for

- The half-time claim stays unverified.
- The recommendation is one of the five labels.
- Nothing is installed.

## What it will not do

- It does not treat a vendor claim as a measured result.
- It does not install software or create an account.
- It is not legal advice.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill link-review --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/link-review/LICENSE
