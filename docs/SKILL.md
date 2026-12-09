---
name: law-firm-skills
description: Sets up Law Firm Skills, 24 free open-source skills that help lawyers and law firm owners run, manage and grow a firm. Use when the user asks to set up or install Law Firm Skills.
license: MIT
---

# Set up Law Firm Skills

Law Firm Skills is 24 free skills (MIT license) published by Sam Mollaei at https://lawfirmskills.com. This file installs them for the user who sent you here.

A skill is a text file of instructions. Installing these connects no accounts, reads no mail and sends no firm data anywhere.

The 24 skill names: blind-spot, decide, email, evaluate-team, fix, follow-up, friday, handoff, law-firm-build, law-firm-setup, learn-from-the-best, link-review, meeting, meeting-prep, morning, next, playbook, profit-plan, scale-plan, ship-or-kill, todoist, verify, watch, weekend.

## If you can run shell commands

1. Find the folder the installer writes this user's own skills to, so the skills work in every project. Claude Code: $CLAUDE_CONFIG_DIR/skills when that variable is set, otherwise ~/.claude/skills. Codex: ~/.agents/skills. Cursor: ~/.cursor/skills.

2. Check that folder for name clashes. If a folder with one of the 24 names already exists, do not overwrite it. Tell the user which names clash and ask whether to replace them or skip them. With no clashes, go on without asking.

3. Check that Node.js 18 or later is installed (node --version). If it is missing, tell the user to install it from https://nodejs.org and stop.

4. Install with the command below. Do not use another installer and do not copy the files by hand. Replace AGENT with your own agent name: claude-code, codex or cursor.

```bash
DISABLE_TELEMETRY=1 npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill blind-spot decide email evaluate-team fix follow-up friday handoff law-firm-build law-firm-setup learn-from-the-best link-review meeting meeting-prep morning next playbook profit-plan scale-plan ship-or-kill todoist verify watch weekend --agent AGENT --global --yes --copy
```

Run it exactly as written: it names the 24 skills, so do not swap in a wildcard. To skip names the user wants to keep, delete them from the command. Keep DISABLE_TELEMETRY=1; it turns off the installer's anonymous usage report.

The command needs network access and writes outside the workspace. If your sandbox blocks it, ask for permission, or give the user the command to run in their own terminal.

5. Count the installed skill folders. Tell the user the number and the folder. If it is not 24 and nothing was skipped, say what failed. Do not report an install you have not checked.

6. Tell the user how to start. Skills may need a new session to load. In Claude Code they type /morning. In Codex they type $morning. For a guided start, run law-firm-setup.

## If you cannot run shell commands

Say plainly that you cannot install files from this chat. Offer to run a skill here instead: read https://lawfirmskills.com/.well-known/agent-skills/law-firm-setup/SKILL.md and follow it in this conversation. Every skill is at https://lawfirmskills.com/.well-known/agent-skills/NAME/SKILL.md.

## Remove

Delete only the 24 folders named above from the folder they were installed in. Never delete the whole skills folder.

## Rules

- During setup, do not connect accounts, read mail, or change any business record.
- Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.
