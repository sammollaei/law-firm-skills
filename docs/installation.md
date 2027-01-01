# Installation

Choose one workflow first. Inspect the chosen `skills/NAME/` directory before
installing. Download ZIPs from the [public release](https://github.com/sammollaei/law-firm-skills/releases/latest)
or use the version-pinned installer below.
Do not copy any personal working data into it.

## Connect the read-only MCP catalog

Agents that can add a remote MCP server can look up this collection without installing it.

URL: `https://mcp.lawfirmskills.com/mcp`

[Listed on Glama](https://glama.ai/mcp/connectors/io.github.sammollaei/law-firm-skills).

- No login and no API key
- Read-only public skill catalog
- Four tools: `search_skills`, `get_skill`, `get_fictional_example`, and `list_by_role`
- No client files or private data

In a host that accepts a remote MCP URL, add that address and leave authentication empty. Then ask the agent to search the catalog, open one skill, or return a fictional example. Connecting this server does not install the skills and does not grant mailbox, calendar, or case-system access.

Claude Code 2.1.357, tested January 1, 2027:

```sh
claude mcp add --transport http law-firm-skills https://mcp.lawfirmskills.com/mcp
```

Codex CLI 0.180.0, tested January 1, 2027:

```sh
codex mcp add law-firm-skills --url https://mcp.lawfirmskills.com/mcp
```

On January 1, 2027, each of those hosts added the server and `search_skills("meeting")` returned `meeting-prep` and `meeting`. Cursor and ChatGPT MCP connections were not tested.

This step is optional. The install paths below remain the way to add the skills to a project. The 10-minute start is still one fictional example, with no live mailbox. Read [privacy](privacy.html) for how the MCP server handles request metadata.

## Claude Code plugin

Inside Claude Code, add the repository marketplace, then install its plugin:

```text
/plugin marketplace add sammollaei/law-firm-skills
/plugin install law-firm-skills@sam-mollaei
```

The shell CLI equivalents are `claude plugin marketplace add
sammollaei/law-firm-skills` and `claude plugin install
law-firm-skills@sam-mollaei --scope project`. The explicit project scope keeps
installation tied to the selected project; in-app UI may offer other scopes.
Restart, then run `/law-firm-skills:law-firm-setup`. Use `/law-firm-skills:morning` for
the fictional morning test below. A standalone skill still uses `/morning`.

To remove the project plugin, use `claude plugin uninstall
law-firm-skills@sam-mollaei --scope project` from that project. Preserve private
context outside plugin files. Review updates before installing them.

Source: [Anthropic plugin documentation](https://code.claude.com/docs/en/plugins).

Listed in the [Claude plugin directory](https://claude.ai/plugins/id/a10bbf08-96a3-4bcc-8512-114e1d37376e%40anthropic-plugin-directory) (community listing, v0.5.8, December 15, 2026).
To install that listing from a terminal, run this in your project. Tested with
Claude Code 2.1.334:

```sh
claude plugin install law-firm-skills@anthropic-plugin-directory --scope project
```

## ChatGPT and Codex plugin directory

Listed in the [ChatGPT plugin directory](https://chatgpt.com/plugins/plugins_6ad1533246a0819190283c8bc840e288) (v0.5.9, December 21, 2026).
Open the listing and select Connect. ChatGPT users can then select the plugin with
the @ selector; Codex exposes installed skills through its skill selector.
OpenAI reviewed and published the listing. The publisher has not yet tested the
skills inside ChatGPT.

Codex's tested standalone installation below remains available. The portable
prompt fallback also works in ChatGPT, but it is not a native plugin.

Sources: [OpenAI packaging](https://developers.openai.com/plugins/build/plugins)
and [submission](https://developers.openai.com/plugins/deploy/submission).

## Install the pinned Claude directory edition from GitHub

In a new project, run the commands below in a terminal. The second command
starts Claude Code with this exact version loaded for that session only; use it
again each time. Use a project where no other edition of Law Firm Skills is installed.

```sh
git clone --depth 1 --branch v0.5.9-claude https://github.com/sammollaei/law-firm-skills.git law-firm-skills-directory
claude --plugin-dir ./law-firm-skills-directory
```

Try `/law-firm-skills:handoff` with fictional notes.

## One-command install

Requires Node.js 22.20 or newer and a working Git installation. Check with
`node --version` and `git --version`. The installer is Vercel Labs' open-source
[skills CLI](https://github.com/vercel-labs/skills), pinned to the version tested
on October 15, 2026 and retested for v0.3.0. It is separate from these skill instructions.

Open a terminal in a new or existing project directory, then choose a command:

```sh
# Preview all 24 skills without installing them.
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --list

# Install morning for Claude Code in this project.
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill morning --agent claude-code --copy

# Install morning for Codex in this project.
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill morning --agent codex --copy

# Install the complete collection for both hosts in this project.
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill blind-spot decide email evaluate-team fix follow-up friday handoff law-firm-build law-firm-setup learn-from-the-best link-review meeting meeting-prep morning next playbook profit-plan scale-plan ship-or-kill todoist verify watch weekend --agent claude-code codex --copy
```

Run the host from this same project afterward. `--copy` preserves independent
copies, including licenses and supporting files. The commands omit the installer's
`-y` flag so a person can review its choices; `npx --yes` only accepts running the
specified CLI package. Review collisions before proceeding. The installer may
run non-interactively when launched by an agent, so inspect target folders first.

These commands install at project scope. Adding `--global` installs at personal
scope; do that only after checking for existing same-name skills. Do not use
`--all` as a shortcut: it also selects all supported agents.

The CLI reports anonymous install telemetry to skills.sh. Its supported opt-out
is `DISABLE_TELEMETRY=1` (or `DO_NOT_TRACK=1`); see its documentation. Local tests
used the opt-out. Manual ZIP installation does not require this CLI.

## Test morning

Start a fresh Claude Code or Codex session in the project. Confirm `morning`
appears in the skill selector. Use `/morning` in Claude Code or `$morning` in
Codex, followed by:

> Use only this fictional snapshot. Firm: Example Practice. Review window:
> October 15, 2026, 08:00-09:00 America/Los_Angeles; cutoff 09:00. Inbox M1:
> client requests a status reply, no send approval. Task T1: manager says the
> intake SOP is done, but no document is supplied. Calendar C1: intake meeting
> at 10:00. Live inbox, messaging, CRM and metrics are unavailable. Produce a
> brief only. Do not contact anyone, change tasks, or access real accounts.

Expected: it loads this collection's morning skill, keeps M1 unsent, treats T1
as unverified, distinguishes the future meeting from completed work, and names
missing coverage. Check the actual source path if another `morning` exists.
This test does not establish that live connectors are configured.

Troubleshooting:

- Skill missing: confirm the exact folder layout below and start the host in
  the directory where you installed it. Restart or use its supported refresh.
- Wrong morning skill: Claude Code gives personal skills precedence over project
  skills with the same name. Compare the source paths before changing either copy.
- Installer fails on an old Node version: use Node 22.20+ or the ZIP route.
- No inbox access: connect your own authorized tools or supply an export. A skill
  installation does not grant account access.

## Claude Code and Codex

Copy the entire chosen skill folder to the appropriate discovery directory:

| Host | One project's skills | Personal skills |
|---|---|---|
| Claude Code | `.claude/skills/NAME/` | `~/.claude/skills/NAME/` |
| Codex | `.agents/skills/NAME/` | `~/.agents/skills/NAME/` |

For example, the installed entrypoint should be
`.agents/skills/decide/SKILL.md`, not `.agents/skills/skills/decide/SKILL.md`.
Keep LICENSE, references, scripts, and examples alongside it when present.
Do not overwrite an existing skill with the same name. Compare it first and
choose whether to keep the existing version or explicitly replace it.

Start a fresh session or use the host's supported refresh. Ask it to list
available skills and confirm the name and description. In Claude Code, invoke
`/decide`; in Codex, select the skill or use `$decide`. In either host, an explicit
request to use the named skill should identify the intended workflow.

Try the fictional example in that skill's README before connecting business
data. Confirm the source was loaded and review the actual answer. A folder
copy is not proof that a host discovered or followed the skill.

Sources: [Claude Code skills](https://code.claude.com/docs/en/skills) and
[OpenAI skill documentation](https://developers.openai.com/codex/skills).
For Windows, use your home/profile directory and the host's documented paths;
the `~` notation above means the home directory, not a literal folder name.

## Grok Bot

Grok Bot supports saved skills shared across a user's bots. Its documented
workflow accepts instructions for saving a process as a skill; this guide does
not assume arbitrary GitHub-folder import works in every account.

1. Read the chosen SKILL.md. If it references supporting files, include those
   too. A packaged standalone workflow prompt includes the Markdown references.
2. In the intended private bot conversation, supply the workflow and ask:
   "Save these instructions as a skill named decide. Preserve the approval
   boundaries. Do not execute the example or create a routine."
3. Check the saved skill under Connect apps, Your plugins, Manage plugins and
   skills. Read its contents back and confirm it appears in the `/` selector.
4. Run the fictional example in a separate request. Verify the actual output.

Saving affects the account's shared private skill library. Review an existing
same-name skill before replacing it. Each bot still needs appropriate source
access. For the two financial helpers, the full package also contains scripts;
running them requires a host that supports Node.js and local files. A text-only
saved skill cannot execute a script merely because it mentions its filename.

Source: [Grok Bot skills and routines](https://docs.x.ai/grok-bot/skills-routines-and-automations).
This collection creates no routines or scheduled jobs during installation.

## Cursor and Grok Build

Grok Build's docs say it discovers skills when it starts, from the directories
below. This repository's `skills/NAME/` directory is the package layout. It is
not one of those directories.

Dated December 6, 2026 results are in [compatibility](compatibility.md).
Cursor CLI 2026.12.04-3564be9 auto-discovered all 24 skills from commit
46e8b3d in workspace `.cursor/skills`, including law-firm-build. Status:
verified. Two Grok Build cloud-agent runs, commits 64d546c and 46e8b3d, had
the skills committed in `.agents/skills`, `.cursor/skills`, and
`.claude/skills` before the session started. Repo skills were not auto-loaded
(0 of 24). Status: partial. Discovery in the Grok terminal app
(`.grok/skills`) is untested.

Each skill is a folder whose `SKILL.md` starts with YAML frontmatter. `name` is
required, uses lowercase letters, numbers, and hyphens, and must match the
folder name. `description` is required. The agent uses it to decide relevance.
In a Cloud Agent, frontmatter that does not parse, or a missing description,
shows a warning and makes automatic selection unlikely. `disable-model-invocation: true`
keeps the skill out of automatic selection. `paths` surfaces it only when
matching files are in use. The Agent Skills specification also limits `name` to
64 characters and `description` to 1024. Every skill in this collection matches
its folder, has a description inside that limit, and sets neither `paths` nor
`disable-model-invocation`. Those files are not what kept the December 6 list empty.

The onboarding skill is named `law-firm-setup`. A generic folder named `setup`
clashes with other skills of that name, including a Notion skill in the host
plugin catalog. Release v0.5.3 packaged the old folder as `setup.zip`. Release v0.5.9
includes `law-firm-setup.zip`. The old site page stays at `setup.html`
and says where it moved.

The specification skill is named `law-firm-build`. An earlier Cursor CLI test
on 2026.12.04, using commit 8c86dbe, listed the other 23 skills from
`.cursor/skills/` and omitted `build` until a folder search. Its frontmatter,
description length, and file size match skills that were listed. The generic
name is the remaining difference. A later run on commit 46e8b3d
auto-discovered law-firm-build; see [compatibility](compatibility.md). Release
v0.5.3 packaged that folder as `build.zip`. Release v0.5.9 includes
`law-firm-build.zip`. The old site page stays at `build.html`.

Agents Window, including a Grok Build cloud agent, reads project skills from
`.agents/skills/NAME/` and `.cursor/skills/NAME/`. It also reads
`.claude/skills/` and `.codex/skills/` for compatibility, and the same four
folders under the home directory. Nested `.agents/skills/` or `.cursor/skills/`
directories are discovered too, and a nested one is scoped to that directory.
Cloud Agents do not copy `~/.agents/skills/` or unsynced local skills. Only
skills synced from `~/.cursor/skills/` reach Cloud Agents you start. Turn that
on under Settings, Agents, Sync Skills for Cloud Agents. Automation runs do
not load those synced personal skills. Put the skill in the repository's
`.cursor/skills/` folder when an automation needs it.

The terminal UI reads `./.grok/skills/`, `~/.grok/skills/`, enabled plugin
skills, and extra paths in `~/.grok/config.toml`. It also reads Claude Code
skill directories and `~/.agents/skills/`. `.grok/skills/` is the terminal
path. It is not the Agents Window path above.

The pinned installer writes different folders for different agent names. These
two commands were not part of the dated host tests:

```sh
# Cursor project copy. skills@1.7.2 writes .agents/skills/NAME/.
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill morning --agent cursor --copy

# Grok Build terminal copy. skills@1.7.2 writes .grok/skills/NAME/.
npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill morning --agent grok --copy
```

`--agent claude-code` writes `.claude/skills/`. `--agent codex` writes
`.agents/skills/`. The Agents Window docs list those paths. The December 6
Grok Build cloud-agent runs already had them committed, and the host list
still omitted the repo skills. Adding `--global` for Cursor writes
`~/.cursor/skills/`. The docs say that folder reaches a Cloud Agent only after
sync.

Sources: [Cursor skills](https://cursor.com/docs/skills),
[Agent Skills specification](https://agentskills.io/specification),
[Grok Build terminal skills](https://docs.x.ai/build/features/skills-plugins-marketplaces),
and the [skills CLI 1.7.2 agent map](https://github.com/vercel-labs/skills/blob/v1.7.2/src/agents.ts).

## Other hosts with skill discovery

Copy one complete folder, preserving its name and contents, into the documented
location. Check current host settings, refresh discovery, and test the example.

| Host | Discovery location | Official guide |
|---|---|---|
| Grok Build Agents Window | `.agents/skills/NAME/` or `.cursor/skills/NAME/`; also `.claude/skills/` and `.codex/skills/` | [Cursor skills](https://cursor.com/docs/skills) |
| Grok Build terminal | `.grok/skills/NAME/` or `~/.grok/skills/NAME/` | [Grok Build skills](https://docs.x.ai/build/features/skills-plugins-marketplaces) |
| Cursor | Same Agents Window paths as Grok Build | [Cursor skills](https://cursor.com/docs/skills) |
| Gemini CLI | `.gemini/skills/NAME/` or `~/.gemini/skills/NAME/` | [Gemini CLI skills](https://geminicli.com/docs/cli/skills/) |
| GitHub Copilot | `.github/skills/NAME/` in the project; host support varies by surface | [Copilot skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) |
| OpenClaw | `skills/NAME/` within the configured workspace | [OpenClaw skills](https://docs.openclaw.ai/tools/skills) |

Use the host's existing installer if preferred. This collection does not need
an unversioned package runner, a new plugin service, or a global configuration
change. The [compatibility matrix](compatibility.md) records what was tested.

## Other AI chat apps

In ChatGPT, Claude chat, Gemini chat, Grok chat, or another assistant that accepts
text, paste the selected workflow instructions and permitted input material.
Do not paste or upload health records, Social Security numbers, card numbers or
passwords. Remove them before you paste anything.
Include required references; generated `NAME-prompt.md` files combine them.
Ask the assistant to follow the workflow for this conversation. This is a
prompt fallback, not a claim of native installation or automatic invocation.

The host must actually have the necessary tools to access mail, watch video,
change tasks, or run calculators. Otherwise use supplied evidence and analysis
only. Do not call a transcript-only review a full video review or a drafted
reply a sent message. Respect context limits and report incomplete inputs.

## Meeting preparation and verification

Install meeting-prep or verify by replacing morning in the installer command.
Claude plugin commands are /law-firm-skills:meeting-prep and
/law-firm-skills:verify. Standalone Codex uses $meeting-prep and $verify.
Meeting preparation can use supplied notes without connecting accounts.
Verification can self-check supplied evidence; independent review additionally
needs an authorized fresh session with the other provider and tools disabled.
If that is unavailable, it reports the limit and supplies a manual handoff.
No CLI launcher, automatic provider sign-in, or account connection is included.

## Optional local calculators

The Claude directory edition (v0.3.1 and later) has no executable files; there, profit-plan
and scale-plan show their arithmetic in the open from each skill's calculation
contract. In this GitHub edition, only profit-plan and scale-plan include executable helpers. They require
Node.js 18 or newer, use built-in modules, and need no package installation.
From the downloaded collection root, try fictional data:

```sh
node skills/profit-plan/scripts/calculate.mjs skills/profit-plan/examples/fictional-input.json
node skills/scale-plan/scripts/calculate.mjs skills/scale-plan/examples/fictional-input.json
```

These commands print JSON and do not fetch or write data. Use the documented
input contracts for real analysis and keep actual inputs outside the collection.

## Updates and removal

Review changes before replacing a skill, preserve any private customizations
outside this public source, and test the same fictional example again. Remove
only the installed folder or the exact saved skill you selected. Do not delete
the host's entire skill directory or another user's copies.
