# Review a video

Review a video using its transcript and visual evidence, extract useful ideas, and assess their relevance to a law firm's work. Use for training videos, software demos, webinars, or a question about a specific recording.

Maintained by Sam Mollaei. Version 0.5.0. Package notes dated November 20, 2026.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Human page: https://lawfirmskills.com/watch.html

Skill file: https://lawfirmskills.com/.well-known/agent-skills/watch/SKILL.md

## Who it is for

A lawyer or law firm owner watching a training video, a demo, or a webinar.

## When to use it

Use it when you have a transcript, and visual notes if the question needs them.

## Fictional example

Fictional. I will paste a transcript of a software demo. Say which ideas could apply to Example Practice's intake checklist, and which claims the transcript does not support. No video file is attached.

## What to look for

- Ideas are tied to the transcript.
- Unsupported claims stay unsupported.
- The missing video is named.

## What it will not do

- It does not download or transcribe a video. No downloader is bundled.
- It does not treat a demo claim as a result for your firm.
- It is not legal advice.

## Install

```sh
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill watch --agent claude-code codex --copy
```

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.

Guide: https://lawfirmskills.com/installation.md

## Privacy

The portable skill bundles no download or transcription program. If you transcribe locally, a later cloud step is still a cloud step, and you choose that destination.

https://lawfirmskills.com/privacy.html

## License

https://github.com/sammollaei/law-firm-skills/blob/v0.5.0/skills/watch/LICENSE
