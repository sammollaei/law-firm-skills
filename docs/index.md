# Free AI skills to run, manage and grow your law firm

24 skills for lawyers and law firm owners. Install in Claude Code or Codex with one line, or copy any skill's prompt into Claude, ChatGPT, Gemini or Grok.

[Listed in the Claude plugin directory (community listing, v0.5.8, December 15, 2026)](https://claude.ai/plugins/id/a10bbf08-96a3-4bcc-8512-114e1d37376e%40anthropic-plugin-directory).
[Listed in the ChatGPT plugin directory (v0.5.9, December 21, 2026)](https://chatgpt.com/plugins/plugins_6ad1533246a0819190283c8bc840e288).

In your agent's chat, send:

    set up https://lawfirmskills.com/SKILL.md

Firm rollout and safety: https://lawfirmskills.com/for-firms.html

Or connect your AI to the skill catalog: https://mcp.lawfirmskills.com/mcp
Listed on Glama: https://glama.ai/mcp/connectors/io.github.sammollaei/law-firm-skills
No login and no API key. Read-only public skill catalog. Tools: search_skills, get_skill, get_fictional_example, list_by_role. No client files or private data.
Claude Code 2.1.357. Tested Jan 1, 2027.
    claude mcp add --transport http law-firm-skills https://mcp.lawfirmskills.com/mcp
Codex CLI 0.180.0. Tested Jan 1, 2027.
    codex mcp add law-firm-skills --url https://mcp.lawfirmskills.com/mcp
Cursor, ChatGPT and other apps that accept a remote MCP URL: add the address above with no authentication (not yet tested). Connection steps: https://lawfirmskills.com/installation.md#connect-the-read-only-mcp-catalog

## What you get

- /law-firm-setup - Picks your first skill and walks you through it on a made-up example.
- /morning - Reviews your inbox, messages and dashboards, completes the work you've authorized, and briefs you on what needs your attention.
- /email - Reads an email thread, does the work behind it, and drafts the reply in the same thread.
- /todoist - Works through your due and overdue tasks, verifies what's done, and reschedules the rest.
- /meeting-prep - Builds a short brief before a meeting: the agenda, past decisions, open commitments and the numbers.
- /meeting - Turns a meeting recording into clear decisions and proposed actions, then completes the work you approve.
- /follow-up - Checks what your team promised against what was delivered and drafts the follow-ups.
- /handoff - Writes a brief so the next person or session can pick up the work without asking you.
- /playbook - Turns a process your firm already runs into written steps with owners and exceptions.
- /evaluate-team - Counts open work by role, with no person's name, or notes what to change on one piece of work.
- /fix - Audits a firm process or document set, repairs what's safe to repair, and ranks the rest for your decision.
- /verify - Checks finished firm work against the evidence, then asks for an independent second review.
- /law-firm-build - Turns an idea into a clear specification, then builds and verifies it after your approval.
- /decide - Compares your options, tests the assumptions behind them, and recommends one.
- /next - Weighs the next actions across your projects and recommends one, or tells you to wait or stop.
- /blind-spot - Uncovers the overlooked assumptions and bottlenecks holding back a goal and says what to tackle first.
- /scale-plan - Works backward from a growth target to the leads, staff and cash it takes.
- /profit-plan - Separates real profit from collected fees and shows where to improve it.
- /ship-or-kill - Reviews 90 days of results and says which projects to continue, pause or stop.
- /weekend - Takes one bottleneck, checks the evidence, and hands you a decision brief for Monday.
- /learn-from-the-best - Studies how top performers do one thing and proposes up to three changes for your firm.
- /watch - Reviews a video, pulls out the useful ideas, and explains how they apply to your firm.
- /link-review - Evaluates an article, post, repo or tool and tells you whether to use it, save it or skip it.
- /friday - Reviews your saved links and delivers a weekly report on which ideas deserve your attention.

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

Catalog: https://lawfirmskills.com/skills.html
Manual install: npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill blind-spot decide email evaluate-team fix follow-up friday handoff law-firm-build law-firm-setup learn-from-the-best link-review meeting meeting-prep morning next playbook profit-plan scale-plan ship-or-kill todoist verify watch weekend --agent claude-code codex --copy

The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.
