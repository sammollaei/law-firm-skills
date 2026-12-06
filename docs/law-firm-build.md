# Specify a tool before you build it

Turn a law firm's idea for a tool, workflow, document, or automation into a concrete specification, then implement and verify it after approval. Use when a request needs more than a simple edit or when the user wants to be interviewed first. The skill name is law-firm-build, not a generic build skill.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/law-firm-build.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/law-firm-build/SKILL.md

## Who it is for

The person with an idea for a tool, a workflow, a document, or an automation.

## When to use it

Use it when a request needs more than a small edit, or when you want to be interviewed before anything is built.

## Fictional example

Fictional Example Practice wants a checklist for opening a matter. Interview me and write a specification first. Do not build it until I approve the spec.

## What to look for

- You get a specification before a build.
- Nothing is built in the first answer.
- Open questions are listed.

## What it will not do

- It does not build before you approve the specification.
- It does not change a production system in this example.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill law-firm-build --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/main/skills/law-firm-build/LICENSE
