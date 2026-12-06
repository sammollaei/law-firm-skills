# Model a growth plan

Work backward from a law firm's growth target to model required demand, delivery capacity, cash timing, quality constraints, and owner workload. Use for growth planning across hourly, flat-fee, contingency, subscription, referral, or mixed practices.

Maintained by Sam Mollaei. Version 0.5.0. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/scale-plan.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/scale-plan/SKILL.md

## Who it is for

A law firm owner planning capacity, cash timing, and owner workload.

## When to use it

Use it to work backward from a target across hourly, flat-fee, contingency, subscription, referral, or mixed work.

## Fictional example

Fictional Example Practice, two lawyers, planning more consults next quarter. Supplied: 40 consults last quarter, one coordinator, cash collected 30 days after the consult. Model demand, capacity, cash timing, and owner workload from these figures. This is a model of the supplied facts, not a forecast of results.

## What to look for

- The model uses the supplied 40 consults and the 30-day lag.
- Owner workload is part of the model.
- It does not state a promised outcome.

## What it will not do

- The model is not a forecast and not a promise of growth.
- The calculator does not use the network or write files.
- It does not move money or hire.
- It is not legal advice.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill scale-plan --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

The optional calculator reads a JSON file you supply and prints numbers. It makes no network calls and writes no files. Keep real figures out of the public repository.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.0/skills/scale-plan/LICENSE
