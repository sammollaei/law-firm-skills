# Audit a process and repair what you may

For law firm operations only, never for software code. Audit a law firm's internal process, document set or office procedure, verify defects, repair authorized reversible issues and rank the rest for a decision. Use only when the request names a law firm or its operations. Do not use to audit, clean up or fix a code project or repository.

Maintained by Sam Mollaei. Version 0.5.9. Package notes dated December 21, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/fix.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/fix/SKILL.md

## Who it is for

The person checking a defined project or internal process.

## When to use it

Use it to verify defects, repair authorized reversible issues, and rank the rest for a decision.

## Fictional example

Fictional project at Example Practice, a law firm. A shared checklist has two broken links. The user approves fixing one link only if the target file is in the supplied folder. Leave the other link for the owner. Do not edit anything else.

## What to look for

- Only the approved link is a candidate for repair.
- The other link is left for the owner.
- A missing target stays unrepaired.

## What it will not do

- It does not repair an issue you did not authorize.
- It does not treat a successful edit as proof of a broader outcome.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill fix --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

A trial uses only text you paste. This page connects no mailbox or case system.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/main/skills/fix/LICENSE
