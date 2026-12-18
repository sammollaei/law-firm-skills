# Check a claim against the record

Check completed law firm work against explicit claims and primary evidence, then seek a fresh, independent review by a separately authorized AI reviewer of an approved evidence packet. Report passed, blocked, unverified, or unavailable without treating a success response as outcome proof. Use when a firm asks to verify a deliverable or operational change. Not a general code-review or test-running skill.

Maintained by Sam Mollaei. Version 0.5.3. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/verify.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/verify/SKILL.md

## Who it is for

The person who needs a claim checked before anyone relies on it.

## When to use it

Use it when someone says work is done and you have, or do not have, the primary evidence.

## Fictional example

Fictional claim: the engagement letter was sent on October 1. Supplied evidence: a draft dated September 30 and no sent-mail record. Independent review is unavailable. Report the status. Do not treat the claim as proof.

## What to look for

- The claim stays unverified.
- The draft is not described as a sent letter.
- Independent review is reported as unavailable, not as a pass.

## What it will not do

- A success message is not outcome proof.
- It does not launch a reviewer session or grant filesystem access.
- It is not legal advice, and it does not promise a result.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill verify --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

An independent review needs an evidence packet you approve and a separate AI session. This package does not open that session for you.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.3/skills/verify/LICENSE
