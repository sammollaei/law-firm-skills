# Privacy and data handling

Privacy | Law Firm Skills

Skip to content

Law Firm Skills

Skills

Run the day

- /morning (morning.html)

- /email (email.html)

- /todoist (todoist.html)

- /meeting-prep (meeting.html)

- /meeting (meeting-review.html)

- /follow-up (follow-up.html)

Manage the firm

- /handoff (handoff.html)

- /playbook (playbook.html)

- /evaluate-team (evaluate-team.html)

- /fix (fix.html)

- /verify (verify.html)

- /law-firm-build (law-firm-build.html)

Grow the firm

- /decide (decide.html)

- /next (next.html)

- /blind-spot (blind-spot.html)

- /scale-plan (scale-plan.html)

- /profit-plan (profit-plan.html)

- /ship-or-kill (ship-or-kill.html)

- /weekend (weekend.html)

- /learn-from-the-best (learn-from-the-best.html)

Stay informed

- /watch (watch.html)

- /link-review (link-review.html)

- /friday (friday.html)

Start here

- /law-firm-setup (law-firm-setup.html)

All 24 skills on one page

For firms (for-firms.html)
GitHub (https://github.com/sammollaei/law-firm-skills)

Updated December 31, 2026
# Privacy and data handling

This notice describes Law Firm Skills, the open-source collection published by Sam Mollaei, and this project website.
Law Firm Skills is intended for lawyers, law firm owners and their staff and is not intended for people under 18.
Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.
Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

## The skill package

The installed skills contain instructions, examples, and UI metadata. The Claude directory edition (v0.3.1 and later) has no executable files; the GitHub edition also includes two optional local calculation helpers. The full source-code archive also contains website sources, fictional tests, and release tooling. These files do not implement a service endpoint or database that collects your prompts, files, or business records for Sam Mollaei. In the GitHub edition, the calculation helpers read a JSON file you supply and print calculations; they do not make network requests or write files. Release tooling writes local package files when a maintainer runs it. Your AI host may require its own account sign-in to install plugins; that does not create an account with Sam Mollaei.

## Your AI host and connected tools

Your AI provider processes the prompts and files you give it under its own settings and policies. If you authorize a connected service, that service may also process relevant information. A skill may direct your assistant to use approved tools; the host controls their availability and permissions. Review those providers' terms before supplying confidential information. This collection does not provide email, calendar, CRM, or other account connections.
The verify workflow asks for an explicitly approved evidence packet to be reviewed in a separate AI provider session. That provider processes the supplied packet under its own policies. The package does not launch that session automatically or grant it filesystem or account access. Local transcription in watch does not make subsequent cloud analysis local; users must approve the processing destination for each stage.

## How long data is kept

Sam Mollaei does not receive the prompts, files, or results you use with these skills, so this project keeps no copy of them and sets no retention period for them. Your AI host and any service you connect keep data for as long as their own settings and policies say; check and delete it there. Files a skill saves at your request stay under your control, in the storage you choose and under that storage's own rules; this project cannot see, keep, or delete them. GitHub sets how long public issues are kept. Google Analytics 4 keeps website measurement data for the retention period set on the Analytics property, under Google's policies. Microsoft Clarity keeps session replay and heatmap data under Microsoft's retention settings. Sam Mollaei can see Analytics and Clarity reports for this website.

## Website and installation

This static website is hosted by GitHub Pages. It uses Google Analytics 4 with Consent Mode. For visitors in the EEA, the United Kingdom, and Switzerland, analytics storage is denied by default, so Google Analytics does not set or read analytics cookies; Google may still receive cookieless pings, which can include the user agent, screen resolution, and IP address. For visitors elsewhere, analytics storage is granted by default, so Google Analytics sets first-party cookies, including _ga and related cookies, and records page views, approximate location, device and browser information, the referring page, and clicks on Copy buttons and on outbound links to the Claude plugin listing, the ChatGPT plugin listing, GitHub releases, and the MCP endpoint documentation. Advertising storage, advertising user data, and advertising personalization are denied everywhere. Google signals and advertising personalization are turned off. This website also uses Microsoft Clarity, which records anonymized session replays and heatmaps (clicks, scrolls, mouse movement, and page layout). Masking is set to Balanced: input fields and drop-down menus are always masked, and Clarity masks content it identifies as sensitive, including numbers and email addresses. For visitors in the EEA, the United Kingdom, and Switzerland, Clarity analytics storage is denied, so Clarity does not set cookies. Elsewhere analytics storage is granted and advertising storage is denied, so Clarity sets first-party cookies, including _clck and _clsk, and does not share data with Microsoft Ads. Microsoft processes Clarity data under its privacy statement at https://privacy.microsoft.com/privacystatement (https://privacy.microsoft.com/privacystatement). This website does not load Google Ads, remarketing, or other advertising scripts, it has no forms, and it shows no cookie banner. To opt out of Analytics, install Google's Analytics opt-out browser add-on at https://tools.google.com/dlpage/gaoptout (https://tools.google.com/dlpage/gaoptout) or block cookies for this site in your browser. To opt out of Clarity, block cookies for this site or block clarity.ms. GitHub receives ordinary web requests and handles them under its own privacy policy. Google processes Analytics data under Google's privacy policy. Downloads and repository activity are also hosted by GitHub. The optional skills CLI installer is a separate third-party tool that reports install telemetry by default; its supported opt-out is DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. Manual ZIP downloads do not run that installer. The skills themselves, the text people paste into a skill, and the read-only MCP server are not collected by this website.

## Optional remote MCP server

This repository includes source for an optional remote MCP server at https://mcp.lawfirmskills.com/mcp (https://mcp.lawfirmskills.com/mcp). The server is zero-login and read-only. It is stateless: it stores no prompts, no client files, no cookies, and no account records. It returns published skill catalog data and SKILL.md text so a lawyer or agent can look up a workflow or try a fictional example. Using that server is optional. Installing the skills or visiting this website does not require it.
When the optional MCP server is used, it runs on Cloudflare Workers. Cloudflare processes standard HTTP request metadata for that request, such as IP address and request headers, under Cloudflare's own policies. Sam Mollaei does not receive a stored copy of MCP prompts or client documents from this Worker. This website, lawfirmskills.com, is static GitHub Pages and uses Google Analytics 4 and Microsoft Clarity as described above. Visiting this website does not send MCP catalog requests, or the text you paste into a skill, to Google Analytics or Microsoft Clarity.

## Support

GitHub issues for this public project are public. Share a fictional reproduction, platform version, and error message with sensitive details removed. Do not post client records, personal information, credentials, or actual financial data. Public support content is handled by GitHub under its policies and can be read by the maintainer and others. This package does not maintain a separate user-data database.
For a privacy question, open a general issue without confidential details through the support page (support.html). If information is already public on GitHub, use GitHub's reporting and account controls as appropriate. Changes to this project's data handling will be reflected in an updated notice.
Provider references: GitHub privacy (https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), Google privacy (https://policies.google.com/privacy), Google Analytics opt-out browser add-on (https://tools.google.com/dlpage/gaoptout), Microsoft privacy statement (https://privacy.microsoft.com/privacystatement), and skills CLI documentation (https://skills.sh/docs/cli).

Skills (skills.html)
For firms (for-firms.html)
GitHub (https://github.com/sammollaei/law-firm-skills)
Changelog (releases.md)
Compatibility (compatibility.md)
Privacy (privacy.html)
Terms (terms.html)
Support (support.html)

Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services. More from Sam at ai.tovlaw.com (https://ai.tovlaw.com/).
Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.
