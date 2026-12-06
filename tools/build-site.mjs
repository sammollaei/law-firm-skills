#!/usr/bin/env node
/**
 * Generate the public site in docs/ from skills and docs/_data/catalog.json.
 * No dependencies. Run: node tools/build-site.mjs
 * Check: node tools/build-site.mjs --check
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const origin = "https://lawfirmskills.com";
const repo = "https://github.com/sammollaei/law-firm-skills";
const publisherLine = "Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.";
const reviewLine = "Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.";
const colophon = "Not legal advice. Verify AI output before it touches a client file.";
const telemetry = "The skills CLI reports anonymous install telemetry unless you set DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. A ZIP download does not run that installer.";
const files = new Map();

const pageExceptions = { "meeting-prep": "meeting.html", meeting: "meeting-review.html" };

function fail(message) {
  throw new Error(message);
}

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function jsonScript(value) {
  return `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`;
}

function prettyDate(iso) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [year, month, day] = iso.split("-").map(Number);
  return `${months[month - 1]} ${day}, ${year}`;
}

function put(path, text) {
  const body = text.endsWith("\n") ? text : `${text}\n`;
  if (/[^\n\r\t\x20-\x7e]/.test(body)) fail(`non-ASCII output: ${path}`);
  files.set(path, body);
}

function putBytes(path, buf) {
  files.set(path, buf);
}

function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw new Error("missing frontmatter");
  const fields = {};
  for (const line of match[1].split("\n")) {
    if (line === "metadata:" || line.startsWith("  ")) {
      const version = line.match(/^ {2}version: "([^"]+)"$/);
      if (version) fields.version = version[1];
      continue;
    }
    const [key, value] = line.split(": ");
    if (key && value) fields[key] = value;
  }
  return fields;
}

function localLinks(text) {
  const found = [];
  const re = /\]\(([^)\s]+)\)/g;
  let match;
  while ((match = re.exec(text))) {
    let target = match[1];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    target = target.split("#")[0];
    if (target) found.push(target);
  }
  return found;
}

function loadSkills() {
  const dir = join(root, "skills");
  const names = readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory()).sort();
  return names.map((name) => {
    const abs = join(dir, name, "SKILL.md");
    const buf = readFileSync(abs);
    const text = buf.toString("utf8");
    const fm = parseFrontmatter(text);
    if (fm.name !== name) throw new Error(`name mismatch in ${name}`);
    return { name, buf, text, description: fm.description, version: fm.version, license: fm.license };
  });
}

function pageFor(name) {
  return pageExceptions[name] || `${name}.html`;
}

function metaDescription(description) {
  const suffix = " Not legal advice. By Sam Mollaei.";
  const max = 160;
  let base = description.trim();
  if (base.length + suffix.length > max) {
    base = base.slice(0, max - suffix.length).replace(/\s+\S*$/, "").replace(/[.,;:]$/, "");
  }
  return `${base}.${suffix}`.replace("..", ".");
}

function installCommand(name) {
  return `npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill ${name} --agent claude-code codex --copy`;
}

const installAll = "npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill '*' --agent claude-code codex --copy";

function num(index) {
  return `&#167; ${String(index + 1).padStart(2, "0")}`;
}

function header() {
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="wrap header-inner">
<a class="brand" href="./"><span class="brand-name">Law Firm Skills</span><span class="brand-tag">Free AI skills for law firms</span></a>
<p class="byline"><span class="badge">By Sam Mollaei</span></p>
<nav aria-label="Main">
<a href="skills.html">Skills</a>
<a href="installation.md">Install</a>
<a href="for-firm-owners.html">For firms</a>
<a class="desk" href="about.html">About</a>
<a class="desk" href="${repo}">GitHub</a>
<details class="nav-more">
<summary>Menu</summary>
<div class="menu-panel">
<a href="about.html">About</a>
<a href="for-solo-lawyers.html">For solo lawyers</a>
<a href="for-staff.html">For staff</a>
<a href="privacy.html">Privacy</a>
<a href="${repo}">GitHub</a>
</div>
</details>
</nav>
</div>
</header>`;
}

function footer() {
  return `<footer class="site-footer">
<div class="wrap">
<div class="footer-grid">
<div>
<h2>Law Firm Skills</h2>
<p>${esc(publisherLine)}</p>
<p><a href="https://ai.tovlaw.com/">ai.tovlaw.com</a></p>
<p>${esc(reviewLine)}</p>
</div>
<div>
<h2>Library</h2>
<a href="skills.html">Skills</a>
<a href="installation.md">Install</a>
<a href="releases.md">Changelog</a>
<a href="llms.txt">llms.txt</a>
<a href="skills.json">skills.json</a>
</div>
<div>
<h2>Who it is for</h2>
<a href="for-firm-owners.html">Firm owners</a>
<a href="for-solo-lawyers.html">Solo lawyers</a>
<a href="for-staff.html">Staff and admin</a>
<a href="about.html">About</a>
<a href="${repo}">GitHub</a>
</div>
<div>
<h2>Notices</h2>
<a href="privacy.html">Privacy</a>
<a href="terms.html">Terms</a>
<a href="support.html">Support</a>
<a href="compatibility.md">Compatibility</a>
<a href="${repo}/blob/v0.5.3/THIRD_PARTY_NOTICES.md">Third-party notices</a>
</div>
</div>
<p class="colophon">${esc(colophon)}</p>
</div>
</footer>`;
}

function layout(opts) {
  const url = opts.path === "index.html" ? `${origin}/` : `${origin}/${opts.path}`;
  const image = opts.image || "preview-home.png";
  const imageAlt = opts.imageAlt || "Law Firm Skills, published by Sam Mollaei.";
  const robots = opts.robots ? `<meta name="robots" content="${esc(opts.robots)}">\n` : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<link rel="canonical" href="${url}">
<meta name="author" content="Sam Mollaei">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Law Firm Skills">
<meta property="og:title" content="${esc(opts.title)}">
<meta property="og:description" content="${esc(opts.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${origin}/${image}">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(opts.title)}">
<meta name="twitter:description" content="${esc(opts.description)}">
<meta name="twitter:image" content="${origin}/${image}">
<meta name="twitter:image:alt" content="${esc(imageAlt)}">
${robots}<link rel="stylesheet" href="styles.css">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="icon" href="icon.png" type="image/png" sizes="512x512">
${opts.jsonld || ""}
</head>
<body>
${header()}
<main id="main">
<div class="wrap">
${opts.body}
</div>
</main>
${footer()}
<script src="site.js"></script>
</body>
</html>
`;
}

function copyBlock(id, label, text) {
  return `<div class="toolbar"><button type="button" class="copy secondary" data-copy="${id}">${esc(label)}</button><span class="copy-status" id="${id}-status" role="status"></span></div>
<pre id="${id}" class="prompt">${esc(text)}</pre>`;
}

function rows(list) {
  return list.map((skill, index) => {
    const hay = `${skill.name} ${skill.title} ${skill.description} ${skill.audience}`.toLowerCase();
    return `<a class="row" href="${pageFor(skill.name)}" data-skill="${esc(hay)}">
<span class="num">${num(index)}</span>
<span><span class="row-title">${esc(skill.title)}</span><span class="row-desc">${esc(skill.description)}</span></span>
</a>`;
  }).join("\n");
}

function groupBlock(group, list, open) {
  const noun = group.id === "start" ? (list.length === 1 ? "skill" : "skills") : "workflows";
  return `<details class="group" id="${group.id}" data-group${open ? " open" : ""}>
<summary><span class="summary-line"><h2>${esc(group.title)}</h2><span class="count"><span data-count>${list.length}</span> ${noun}</span></span></summary>
${rows(list)}
</details>`;
}

function person() {
  return { "@type": "Person", name: "Sam Mollaei", url: "https://ai.tovlaw.com/" };
}

function skillBlob(name, leaf) {
  const ref = name === "law-firm-setup" || name === "law-firm-build" ? "main" : "v0.5.3";
  return `${repo}/blob/${ref}/skills/${name}/${leaf}`;
}

function licenseLinks(name) {
  const links = [`<a href="${skillBlob(name, "LICENSE")}">MIT license for ${esc(name)}</a>`];
  if (name === "watch") {
    links.push(`<a href="${repo}/blob/v0.5.3/skills/watch/UPSTREAM_LICENSE">Upstream MIT license (Bradley Bonanno)</a>`);
    links.push(`<a href="${repo}/blob/v0.5.3/skills/watch/THIRD_PARTY_NOTICES.md">Watch third-party notice</a>`);
  }
  links.push(`<a href="${repo}/blob/v0.5.3/THIRD_PARTY_NOTICES.md">Collection third-party notices</a>`);
  return links;
}

function skillBody(skill, model) {
  const page = pageFor(skill.name);
  const md = page.replace(/\.html$/, ".md");
  const install = installCommand(skill.name);
  const alias = skill.name === "meeting-prep"
    ? `<p>This page is the meeting-prep workflow, at the same address as before. The skill named meeting is for after the meeting, when you have a recording or a transcript. <a href="meeting-review.html">Review a meeting</a>.</p>`
    : skill.name === "meeting"
      ? `<p>This is the meeting skill, used after a meeting. To prepare before the meeting, use <a href="meeting.html">Prepare for a meeting</a>, which is meeting-prep.</p>`
      : "";
  const look = skill.lookFor.map((item) => `<li>${esc(item)}</li>`).join("");
  const wont = skill.willNot.map((item) => `<li>${esc(item)}</li>`).join("");
  const related = skill.related.map((name) => {
    const other = model.byName.get(name);
    return `<a href="${pageFor(name)}"><span>Related</span><strong>${esc(other.title)}</strong></a>`;
  }).join("");
  const extraPrivacy = skill.privacy ? `<p>${esc(skill.privacy)}</p>` : "";
  return `<p class="crumbs"><a href="./">Law Firm Skills</a> / <a href="skills.html#${skill.category}">${esc(skill.groupTitle)}</a></p>
<p class="kicker">${esc(skill.groupTitle)}</p>
<h1>${esc(skill.title)}</h1>
<p class="lead">${esc(skill.description)}</p>
${alias}
<p class="meta">Maintained by Sam Mollaei. Version ${esc(skill.version)}. Package notes dated ${esc(model.packagePretty)}. <a href="${md}">View the markdown for this page</a>.</p>
<h2>What it does</h2>
<p>It gives your assistant a written method for this task. You can read the instructions before you install them.</p>
<ol class="steps">
<li>Copy the fictional example into a chat you already use.</li>
<li>Read the draft and compare it with the list below.</li>
<li>If you want it in Claude Code or Codex, use the install command. Then run it only on notes you are allowed to use.</li>
</ol>
<h2>Who it is for</h2>
<p>${esc(skill.audience)}</p>
<h2>When to use it</h2>
<p>${esc(skill.when)}</p>
<h2>A fictional example</h2>
<p>Example Practice is made up. Do not paste a real client, employee, or firm record.</p>
${copyBlock("example-text", "Copy example", skill.example)}
<h3>What to look for</h3>
<ul>${look}</ul>
<p>Check the answer you actually get. This page does not promise that every assistant will do this.</p>
<h2>What it will not do</h2>
<ul>${wont}</ul>
<h2 id="install">Install</h2>
<p>Node.js 22.20 or newer and Git. This installs ${esc(skill.name)} for Claude Code and Codex. Restart the host in that project, then use <code>/law-firm-skills:${esc(skill.name)}</code> in Claude Code or <code>$${esc(skill.name)}</code> in Codex. A standalone install uses <code>/${esc(skill.name)}</code>.</p>
${copyBlock("install-cmd", "Copy install command", install)}
<p class="fine">${esc(telemetry)} <a href="installation.md">Read the installation guide</a> for one host, a ZIP, and removal.</p>
<pre class="prompt">/plugin marketplace add sammollaei/law-firm-skills
/plugin install law-firm-skills@sam-mollaei</pre>
<p class="fine">Those two lines run inside Claude Code. ${skill.name === "law-firm-setup" || skill.name === "law-firm-build"
    ? `Release v${esc(model.version)} packages the previous folder as <a href="${repo}/releases/download/v${model.version}/${skill.name === "law-firm-build" ? "build" : "setup"}.zip">${skill.name === "law-firm-build" ? "build" : "setup"}.zip</a>. It does not include ${esc(skill.name)}.zip. A later release has to add that asset. Current source is on main.`
    : `<a href="${repo}/releases/download/v${model.version}/${skill.name}.zip">Download the ${esc(skill.name)} folder from release v${esc(model.version)}</a>.`} No public directory listing is live yet.</p>
<h2>Privacy</h2>
<p>This page does not connect a mailbox, a calendar, or a case system. A trial uses only text you paste. Your AI host processes what you submit under its own policy. ${esc(reviewLine)}</p>
${extraPrivacy}
<p><a href="privacy.html">Read the privacy notice</a>.</p>
<h2>Source and license</h2>
<p><a href=".well-known/agent-skills/${skill.name}/SKILL.md">Read the skill file on this site</a>. <a href="${skillBlob(skill.name, "SKILL.md")}">Read it on GitHub</a>.</p>
<p>${licenseLinks(skill.name).join(" ")}</p>
<h2>Related workflows</h2>
<div class="related">${related}</div>`;
}

function skillJsonLd(skill) {
  const url = `${origin}/${pageFor(skill.name)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HowTo",
        name: skill.title,
        description: skill.description,
        url,
        author: person(),
        publisher: person(),
        license: "https://opensource.org/licenses/MIT",
        step: [
          { "@type": "HowToStep", position: 1, name: "Copy a fictional example", text: "Paste the fictional example into a chat you already use." },
          { "@type": "HowToStep", position: 2, name: "Review the draft", text: "Read the draft and compare it with the checks on the page." },
          { "@type": "HowToStep", position: 3, name: "Install if you want the workflow in your assistant", text: installCommand(skill.name) }
        ]
      },
      {
        "@type": "SoftwareSourceCode",
        name: skill.name,
        description: skill.description,
        url,
        codeRepository: `${repo}/tree/v${skill.version}/skills/${skill.name}`,
        programmingLanguage: "Markdown",
        license: "https://opensource.org/licenses/MIT",
        version: skill.version,
        author: person(),
        publisher: person()
      }
    ]
  };
}

function skillMarkdown(skill, model) {
  const page = pageFor(skill.name);
  const lines = [
    `# ${skill.title}`,
    "",
    skill.description,
    "",
    `Maintained by Sam Mollaei. Version ${skill.version}. Package notes dated ${model.packagePretty}.`,
    "",
    publisherLine,
    "",
    reviewLine,
    "",
    `Human page: ${origin}/${page}`,
    "",
    `Skill file: ${origin}/.well-known/agent-skills/${skill.name}/SKILL.md`,
    "",
    "## Who it is for",
    "",
    skill.audience,
    "",
    "## When to use it",
    "",
    skill.when,
    "",
    "## Fictional example",
    "",
    skill.example,
    "",
    "## What to look for",
    "",
    ...skill.lookFor.map((item) => `- ${item}`),
    "",
    "## What it will not do",
    "",
    ...skill.willNot.map((item) => `- ${item}`),
    "",
    "## Install",
    "",
    "```sh",
    installCommand(skill.name),
    "```",
    "",
    telemetry,
    "",
    `Guide: ${origin}/installation.md`,
    "",
    "## Privacy",
    "",
    skill.privacy || "A trial uses only text you paste. This page connects no mailbox or case system.",
    "",
    `${origin}/privacy.html`,
    "",
    "## License",
    "",
    skillBlob(skill.name, "LICENSE"),
    ""
  ];
  return lines.join("\n");
}

function checklist() {
  return `<ol class="steps">
<li>Read the <a href="privacy.html">privacy notice</a>. This site sets no project analytics and no project cookies.</li>
<li>Try one fictional example before anyone connects a mailbox or a case system.</li>
<li>Do not paste client files, secrets, or personnel records into a chat.</li>
<li>${esc(telemetry)}</li>
<li>Claude Code and Codex have dated v0.5.0 checks from November 20, 2026. <a href="compatibility.md">Read the compatibility guide</a> before you treat another host as tested. On December 6, 2026, Cursor CLI verified discovery of all 24 skills from commit 46e8b3d. The Grok Build cloud agent did not auto-load repo skills (0 of 24) on commits 64d546c and 46e8b3d; that check is partial. Grok Bot, Gemini CLI, and GitHub Copilot are documented, and live discovery or execution was untested for those hosts. The guide also records an older OpenClaw discovery check and its limits.</li>
<li>No public ChatGPT or Claude directory listing is live yet.</li>
<li>Remove only the installed folder or the exact saved skill you selected. For the Claude Code project plugin, the installation guide uses <code>claude plugin uninstall law-firm-skills@sam-mollaei --scope project</code>. Do not delete the host's entire skill directory.</li>
<li>${esc(reviewLine)}</li>
<li>${esc(publisherLine)}</li>
</ol>`;
}

function faqs(model) {
  return [
    ["What is a Law Firm Skill?", `A skill is a set of written instructions your AI assistant follows for one kind of work. You can read it before you install it. This collection has ${model.workflowCount} workflows, plus the law-firm-setup skill. It is free under the MIT license.`],
    ["Is it free?", "Yes. The instructions are free to use, modify, and share under the MIT license. Your own AI account may have its own charges. Law Firm Skills does not bill you and does not run an email list."],
    ["Does it see client files?", "Not from this website. The site is static. It sets no project cookies and no analytics. A skill does not connect your email or your case system. If you paste notes, or approve a tool in your AI host, that host processes them under its own policy. Do not paste real client files into a trial."],
    ["Is it legal advice?", `${reviewLine} ${publisherLine} No result is promised. The workflows do not determine current law or calculate a legal deadline.`],
    ["Which assistants can I use?", "Paste a fictional example into a chat you already use. Claude Code and Codex have dated install checks for v0.5.0 on November 20, 2026. Other hosts are listed in the compatibility guide. Live discovery or execution is untested except where that guide records a narrower check. No public directory listing is live yet."],
    ["How do I remove it?", "Remove only the installed folder or the exact saved skill you selected. For the Claude Code project plugin, the installation guide uses claude plugin uninstall law-firm-skills@sam-mollaei --scope project. Do not delete the host's whole skill directory."]
  ];
}

function home(model) {
  const featured = model.skills.filter((skill) => skill.featured);
  const workflowGroups = model.groups.filter((group) => group.id !== "start");
  const faq = faqs(model);
  const faqHtml = faq.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join("\n");
  const strip = [
    ["run", "Run", "Plan the day, the inbox, and the meetings."],
    ["manage", "Manage", "Hand off work, write a process down, and check a claim."],
    ["grow", "Grow", "Plan capacity, profit, and which projects to keep."]
  ].map(([id, title, text]) => `<a class="panel" href="skills.html#${id}"><p class="kicker">${title}</p><h3>${esc(model.groups.find((group) => group.id === id).title)}</h3><p>${esc(text)}</p></a>`).join("");
  const body = `<section class="hero">
<div>
<p class="kicker">Free and open source</p>
<h1>Free AI skills to <span class="accent">run, manage and grow your law firm</span></h1>
<p class="stand">Law Firm Skills are open-source workflows for lawyers and law firm owners. Plan your day, prepare meetings, hand off work, and plan growth in the assistant you already use. Try one fictional example before you install anything.</p>
<ul class="chips">
<li><span>${model.workflowCount} workflows</span></li>
<li><span>Free and open source (MIT)</span></li>
<li><span>v${esc(model.version)}</span></li>
<li><span>Site updated ${esc(model.sitePretty)}</span></li>
</ul>
</div>
<div class="hero-card" id="try">
<p class="kicker">Try it in 2 minutes</p>
<h2>No mailbox. No client file.</h2>
<p>Start with a made-up morning at Example Practice, or install the library if you already use Claude Code or Codex.</p>
<details class="try-block" open>
<summary>Copy a fictional prompt</summary>
${copyBlock("home-example", "Copy prompt", model.byName.get("morning").example)}
<p class="fine"><a href="morning.html">Open the morning workflow</a> for what to look for.</p>
</details>
<details class="try-block" id="install">
<summary>Install for Claude Code or Codex</summary>
${copyBlock("home-install", "Copy install command", installAll)}
<p class="fine">${esc(telemetry)} The command installs all ${model.workflowCount} workflows plus law-firm-setup. <a href="installation.md">Read the installation guide</a>.</p>
</details>
</div>
</section>
<section class="section" id="paths">
<h2>Run, manage, and grow</h2>
<div class="strip">${strip}</div>
</section>
<section class="section" id="tasks">
<h2>Start here</h2>
<p>Four places to try first. Setup is the guided start. The other three are workflows.</p>
${rows(featured)}
</section>
<section class="section" id="what">
<h2>What a skill is</h2>
<p>A skill is a text file your assistant can follow. It is not a connection to your firm's accounts, and it is not a result by itself.</p>
<ol class="steps">
<li>Pick a task from the catalog.</li>
<li>Paste a fictional example, or install the file.</li>
<li>Review the draft before anyone relies on it.</li>
</ol>
</section>
<section class="section catalog" id="skills">
<h2>The catalog</h2>
<p><a href="skills.html">Open the full skills page</a> to filter the list. Counts come from the skill files in this release.</p>
${workflowGroups.map((group) => groupBlock(group, model.grouped.get(group.id), false)).join("\n")}
</section>
<section class="section">
<h2>Try it without installing</h2>
<p>You do not need Claude Code or Node for the first trial. Paste the fictional morning prompt in the card above. <a href="morning.html">The morning page</a> lists what to look for. The full instruction file is <a href=".well-known/agent-skills/morning/SKILL.md">morning/SKILL.md</a>.</p>
</section>
<section class="section safety" id="staff">
<h2>Before you roll this out</h2>
<p>For a managing partner, a solo lawyer, or the person setting this up for staff. <a href="for-firm-owners.html">Firm owners</a>, <a href="for-solo-lawyers.html">solo lawyers</a>, and <a href="for-staff.html">staff</a> each have a short path.</p>
${checklist()}
<p>The collection declares no MCP servers and no author-operated data service. Work in a mailbox, a task list, a calendar, or a financial record uses tools you already approved in your AI host.</p>
</section>
<section class="section faq" id="faq">
<h2>Questions</h2>
${faqHtml}
</section>`;
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "Law Firm Skills",
        url: `${origin}/`,
        description: "Free AI skills for lawyers and law firm owners.",
        publisher: person()
      },
      {
        "@type": "ItemList",
        name: "Law Firm Skills workflows",
        numberOfItems: model.workflowCount,
        itemListElement: model.workflows.map((skill, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: skill.title,
          url: `${origin}/${pageFor(skill.name)}`
        }))
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a }
        }))
      }
    ]
  };
  return layout({
    path: "index.html",
    title: "Free AI skills to run, manage and grow your law firm | Sam Mollaei",
    description: `${model.workflowCount} free workflows for lawyers and law firm owners, plus the law-firm-setup skill, by Sam Mollaei. Try a fictional example first. Not legal advice.`,
    image: "preview-home.png",
    imageAlt: "Law Firm Skills, published by Sam Mollaei.",
    jsonld: jsonScript(graph),
    body
  });
}

function skillsPage(model) {
  const filter = `<div class="filter-row">
<label for="skill-filter">Filter workflows</label>
<input id="skill-filter" type="search" placeholder="Type a task, such as meeting or handoff" autocomplete="off">
</div>
<p id="filter-status" role="status" class="fine"></p>
<p class="fine">The list below is complete without JavaScript. The filter only hides rows.</p>`;
  const blocks = model.groups.map((group) => groupBlock(group, model.grouped.get(group.id), true)).join("\n");
  const body = `<p class="crumbs"><a href="./">Law Firm Skills</a></p>
<h1>Skills for lawyers and law firm owners</h1>
<p class="lead">${model.workflowCount} workflows, plus law-firm-setup, in release v${esc(model.version)}. Grouped for running the day, managing the firm, planning growth, and staying informed.</p>
${filter}
<div class="chips" style="margin-bottom:18px">
${model.groups.map((group) => `<a class="chip" href="#${group.id}">${esc(group.title)}</a>`).join("")}
</div>
${blocks}
<p class="fine">Published by Sam Mollaei. Machine-readable lists: <a href="llms.txt">llms.txt</a>, <a href="skills.json">skills.json</a>, and <a href=".well-known/agent-skills/index.json">the draft discovery index</a>. That index supports a draft format. This site does not claim that a particular assistant uses it.</p>`;
  return layout({
    path: "skills.html",
    title: "Skills | Law Firm Skills",
    description: `Browse ${model.workflowCount} free workflows for lawyers and law firm owners, plus law-firm-setup. Published by Sam Mollaei. Not legal advice.`,
    jsonld: jsonScript({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Law Firm Skills catalog",
      url: `${origin}/skills.html`,
      publisher: person(),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: model.workflowCount,
        itemListElement: model.workflows.map((skill, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: skill.title,
          url: `${origin}/${pageFor(skill.name)}`
        }))
      }
    }),
    body
  });
}

function rolePage(model, spec) {
  const links = spec.names.map((name) => {
    const skill = model.byName.get(name);
    return `<a href="${pageFor(name)}">${esc(skill.title)}</a>`;
  }).join(", ");
  const body = `<p class="crumbs"><a href="./">Law Firm Skills</a></p>
<h1>${esc(spec.title)}</h1>
<p class="lead">${esc(spec.lead)}</p>
<p>${esc(publisherLine)}</p>
<h2>Start with these</h2>
<p>${links}.</p>
<h2>Before you roll this out</h2>
${checklist()}
${spec.extra}
<p><a href="skills.html">Browse every workflow</a>.</p>`;
  return layout({
    path: spec.path,
    title: `${spec.title} | Law Firm Skills`,
    description: spec.description,
    jsonld: jsonScript({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: spec.title,
      url: `${origin}/${spec.path}`,
      description: spec.description,
      publisher: person(),
      author: person()
    }),
    body
  });
}

function aboutPage(model) {
  const body = `<p class="crumbs"><a href="./">Law Firm Skills</a></p>
<h1>About</h1>
<p class="lead">${esc(publisherLine)}</p>
<p>Law Firm Skills is a free, open-source collection of written workflows. Lawyers and law firm owners use them to run the day's work, manage handoffs and reviews, and plan what the firm does next. The current package is v${esc(model.version)}, with ${model.workflowCount} workflows plus law-firm-setup. This website was updated ${esc(model.sitePretty)}.</p>
<p>${esc(reviewLine)} No result is promised.</p>
<p>Sam Mollaei publishes the collection under the <a href="${repo}/blob/v${model.version}/LICENSE">MIT License</a>. More of his work is at <a href="https://ai.tovlaw.com/">ai.tovlaw.com</a>. The source is on <a href="${repo}">GitHub</a>.</p>
<p>Keep the <a href="${repo}/blob/v${model.version}/THIRD_PARTY_NOTICES.md">third-party notices</a> with any copy you share. The watch workflow includes an upstream MIT license from Bradley Bonanno.</p>
<h2>For AI assistants</h2>
<p>These files list the same skills: <a href="llms.txt">llms.txt</a>, <a href="llms-full.txt">llms-full.txt</a>, <a href="skills.json">skills.json</a>, and <a href=".well-known/agent-skills/index.json">.well-known/agent-skills/index.json</a>. The well-known index supports the draft Agent Skills discovery format, version 0.2.0. This site does not claim that a particular assistant downloads it.</p>`;
  return layout({
    path: "about.html",
    title: "About | Law Firm Skills",
    description: "Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.",
    jsonld: jsonScript({
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "About Law Firm Skills",
      url: `${origin}/about.html`,
      publisher: person(),
      author: person()
    }),
    body
  });
}

function privacyPage() {
  const body = `<article class="prose">
<p class="kicker">Updated December 6, 2026</p>
<h1>Privacy and data handling</h1>
<p>This notice describes Law Firm Skills, the open-source collection published by Sam Mollaei, and this project website.</p>
<p>Law Firm Skills is intended for lawyers, law firm owners and their staff and is not intended for people under 18.</p>
<p>${esc(publisherLine)}</p>
<p>${esc(reviewLine)}</p>
<h2>The skill package</h2>
<p>The installed skills contain instructions, examples, and UI metadata. The Claude directory edition (v0.3.1 and later) has no executable files; the GitHub edition also includes two optional local calculation helpers. The full source-code archive also contains website sources, fictional tests, and release tooling. These files do not implement a service endpoint or database that collects your prompts, files, or business records for Sam Mollaei. In the GitHub edition, the calculation helpers read a JSON file you supply and print calculations; they do not make network requests or write files. Release tooling writes local package files when a maintainer runs it. Your AI host may require its own account sign-in to install plugins; that does not create an account with Sam Mollaei.</p>
<h2>Your AI host and connected tools</h2>
<p>Your AI provider processes the prompts and files you give it under its own settings and policies. If you authorize a connected service, that service may also process relevant information. A skill may direct your assistant to use approved tools; the host controls their availability and permissions. Review those providers' terms before supplying confidential information. This collection does not provide email, calendar, CRM, or other account connections.</p>
<p>The verify workflow asks for an explicitly approved evidence packet to be reviewed in a separate AI provider session. That provider processes the supplied packet under its own policies. The package does not launch that session automatically or grant it filesystem or account access. Local transcription in watch does not make subsequent cloud analysis local; users must approve the processing destination for each stage.</p>
<h2>Website and installation</h2>
<p>This static website is hosted by GitHub Pages. It contains no project analytics, advertising scripts, forms, or cookies set by this project. GitHub receives ordinary web requests and handles them under its own privacy policy. Downloads and repository activity are also hosted by GitHub. The optional skills CLI installer is a separate third-party tool that reports install telemetry by default; its supported opt-out is DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. Manual ZIP downloads do not run that installer.</p>
<h2>Support</h2>
<p>GitHub issues for this public project are public. Share a fictional reproduction, platform version, and error message with sensitive details removed. Do not post client records, personal information, credentials, or actual financial data. Public support content is handled by GitHub under its policies and can be read by the maintainer and others. This package does not maintain a separate user-data database.</p>
<p>For a privacy question, open a general issue without confidential details through the <a href="support.html">support page</a>. If information is already public on GitHub, use GitHub's reporting and account controls as appropriate. Changes to this project's data handling will be reflected in an updated notice.</p>
<p>Provider references: <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy</a> and <a href="https://skills.sh/docs/cli">skills CLI documentation</a>.</p>
</article>`;
  return layout({
    path: "privacy.html",
    title: "Privacy | Law Firm Skills",
    description: "How Law Firm Skills handles package, website, installation, and support data.",
    imageAlt: "Law Firm Skills, published by Sam Mollaei.",
    body
  });
}

function termsPage() {
  const body = `<article class="prose">
<h1>Terms and license</h1>
<p>Law Firm Skills is published by Sam Mollaei under the <a href="${repo}/blob/main/LICENSE">MIT License</a>. That license governs the software and instructions. It permits commercial use, modification, and redistribution while requiring preservation of its copyright and permission notices. The license includes its warranty disclaimer and limitation of liability.</p>
<p>${esc(publisherLine)}</p>
<p>${esc(reviewLine)}</p>
<p>Preserve the <a href="${repo}/blob/main/THIRD_PARTY_NOTICES.md">third-party notices</a>, including attribution for the adapted watch workflow, when redistributing relevant files.</p>
<h2>Scope</h2>
<p>Use these workflows for practice operations and management. Do not rely on them to determine current law or calculate legal deadlines. Installation does not authorize client communications, financial movement, employment decisions, filings, or account changes. You control the inputs and permissions and review outputs before relying on them.</p>
<p>Your AI provider, connected services, GitHub, and any installer have their own terms. Installing this collection does not replace those terms, guarantee a particular result, or promise support or continued availability on any platform.</p>
<p>See <a href="privacy.html">privacy</a> for data handling and <a href="support.html">support</a> for questions and bug reports.</p>
</article>`;
  return layout({
    path: "terms.html",
    title: "Terms | Law Firm Skills",
    description: "MIT license and usage scope for Law Firm Skills.",
    imageAlt: "Law Firm Skills, published by Sam Mollaei.",
    body
  });
}

function supportPage() {
  const body = `<article class="prose">
<h1>Get help</h1>
<p>Start with the <a href="installation.md">installation guide</a> and <a href="compatibility.md">tested platform status</a>.</p>
<h2>If a skill does not appear</h2>
<ol>
<li>Restart your AI host in the project where you installed it. Cursor CLI read all 24 skills from workspace <code>.cursor/skills/</code> on December 6, 2026. A Grok Build cloud agent the same day did not auto-load repo skills from <code>.agents/skills/</code>, <code>.cursor/skills/</code>, or <code>.claude/skills/</code>. This repository's <code>skills/NAME/</code> folder is not a discovery directory. See <a href="compatibility.md">compatibility</a>.</li>
<li>Check whether you installed a standalone skill or the plugin. Claude plugin commands use <code>/law-firm-skills:morning</code>; standalone skills use <code>/morning</code>. The onboarding skill is <code>law-firm-setup</code>.</li>
<li>Check for an existing skill with the same name. Confirm the actual source path before replacing anything.</li>
<li>Try the fictional morning example in the installation guide before connecting business data.</li>
</ol>
<h2>Report a bug or suggest an improvement</h2>
<p><a class="btn" href="${repo}/issues/new">Open a GitHub issue</a></p>
<p>Include the platform and version, skill name, steps to reproduce, expected result, and a fictional example. Remove sensitive details from logs and screenshots. Issues are public. Support is community based, with no response-time guarantee.</p>
<h2>Share a result</h2>
<p>Tell us which workflow helped and what remained difficult. Use fictional or anonymized examples that you have permission to share. A screenshot or claim is not permission to publish someone else's information.</p>
</article>`;
  return layout({
    path: "support.html",
    title: "Support | Law Firm Skills",
    description: "Installation troubleshooting and public support for Law Firm Skills.",
    imageAlt: "Law Firm Skills, published by Sam Mollaei.",
    body
  });
}

function proseMarkdown(title, html) {
  const text = html
    .replace(/<h1>/g, "# ")
    .replace(/<h2>/g, "\n## ")
    .replace(/<h3>/g, "\n### ")
    .replace(/<\/h[1-3]>/g, "\n")
    .replace(/<li>/g, "- ")
    .replace(/<\/li>/g, "\n")
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `# ${title}\n\n${text}\n`;
}

function buildModel() {
  const catalog = JSON.parse(readFileSync(join(root, "docs/_data/catalog.json"), "utf8"));
  const loaded = loadSkills();
  const byFolder = new Map(loaded.map((skill) => [skill.name, skill]));
  const catalogNames = catalog.skills.map((skill) => skill.name);
  if (catalogNames.length !== new Set(catalogNames).size) throw new Error("duplicate catalog names");
  const folderNames = new Set(loaded.map((skill) => skill.name));
  for (const name of catalogNames) if (!folderNames.has(name)) throw new Error(`catalog skill missing on disk: ${name}`);
  for (const name of folderNames) if (!catalogNames.includes(name)) throw new Error(`disk skill missing from catalog: ${name}`);
  const groups = catalog.groups;
  const groupTitle = new Map(groups.map((group) => [group.id, group.title]));
  const skills = catalog.skills.map((entry) => {
    const disk = byFolder.get(entry.name);
    return {
      ...entry,
      description: disk.description,
      version: disk.version,
      license: disk.license,
      groupTitle: groupTitle.get(entry.category)
    };
  });
  const grouped = new Map(groups.map((group) => [group.id, skills.filter((skill) => skill.category === group.id)]));
  const workflows = skills.filter((skill) => skill.category !== "start");
  return {
    version: catalog.version,
    siteUpdated: catalog.siteUpdated,
    packageDocumented: catalog.packageDocumented,
    sitePretty: prettyDate(catalog.siteUpdated),
    packagePretty: prettyDate(catalog.packageDocumented),
    groups,
    skills,
    workflows,
    workflowCount: workflows.length,
    skillCount: skills.length,
    grouped,
    byName: new Map(skills.map((skill) => [skill.name, skill])),
    loaded
  };
}

function publishSkillCopies(loaded) {
  for (const skill of loaded) {
    const destRoot = `docs/.well-known/agent-skills/${skill.name}`;
    putBytes(`${destRoot}/SKILL.md`, skill.buf);
    const queue = localLinks(skill.text).map((rel) => ({ base: "", rel }));
    const seen = new Set(["SKILL.md"]);
    while (queue.length) {
      const item = queue.shift();
      const combined = posix.normalize(posix.join(item.base, item.rel));
      if (combined.startsWith("..") || seen.has(combined)) {
        if (combined.startsWith("..")) throw new Error(`escaping link in ${skill.name}: ${combined}`);
        continue;
      }
      seen.add(combined);
      const abs = join(root, "skills", skill.name, combined);
      if (!existsSync(abs)) throw new Error(`missing linked file skills/${skill.name}/${combined}`);
      const buf = readFileSync(abs);
      putBytes(`${destRoot}/${combined}`, buf);
      if (combined.endsWith(".md")) {
        const base = posix.dirname(combined);
        for (const rel of localLinks(buf.toString("utf8"))) queue.push({ base: base === "." ? "" : base, rel });
      }
    }
  }
}

function discoveryIndex(loaded) {
  const skills = loaded.slice().sort((a, b) => a.name.localeCompare(b.name)).map((skill) => ({
    name: skill.name,
    type: "skill-md",
    description: skill.description,
    url: `${origin}/.well-known/agent-skills/${skill.name}/SKILL.md`,
    digest: `sha256:${createHash("sha256").update(skill.buf).digest("hex")}`
  }));
  return `${JSON.stringify({ $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json", skills }, null, 2)}\n`;
}

function skillsJson(model) {
  const body = {
    publisher: "Sam Mollaei",
    license: "MIT",
    version: model.version,
    updated: model.siteUpdated,
    packageDocumented: model.packageDocumented,
    homepage: `${origin}/`,
    icon: `${origin}/icon.png`,
    screenshots: [
      `${origin}/listings/daily-plan.png`,
      `${origin}/listings/meeting-next-steps.png`,
      `${origin}/listings/skill-catalog.png`
    ],
    repository: repo,
    install: {
      library: installAll,
      one: "npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill NAME --agent claude-code codex --copy",
      telemetry
    },
    skills: model.skills.map((skill) => ({
      name: skill.name,
      category: skill.category,
      title: skill.title,
      description: skill.description,
      page: `${origin}/${pageFor(skill.name)}`,
      markdown: `${origin}/${pageFor(skill.name).replace(/\.html$/, ".md")}`,
      skill_md: `${origin}/.well-known/agent-skills/${skill.name}/SKILL.md`,
      source: skillBlob(skill.name, "SKILL.md"),
      version: skill.version,
      updated: model.packageDocumented
    }))
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function llmsText(model, full) {
  const lines = [
    "# Law Firm Skills",
    "",
    `> Free, open-source AI skills for lawyers and law firm owners. ${model.workflowCount} workflows plus the law-firm-setup skill. Release v${model.version}.`,
    "",
    publisherLine,
    "",
    reviewLine,
    "",
    colophon,
    "",
    `Homepage: ${origin}/`,
    `Icon: ${origin}/icon.png`,
    `Listing images: ${origin}/listings/daily-plan.png ${origin}/listings/meeting-next-steps.png ${origin}/listings/skill-catalog.png`,
    `Publisher: Sam Mollaei (${origin}/about.html)`,
    "License: MIT",
    `Install: ${installAll}`,
    telemetry,
    "",
    "The file .well-known/agent-skills/index.json supports the draft Agent Skills discovery format, version 0.2.0. This site does not claim that a particular assistant uses it.",
    "",
    "## Pages",
    "",
    `- [Home](${origin}/): free AI skills to run, manage and grow a law firm`,
    `- [Skills](${origin}/skills.html): the catalog`,
    `- [Firm owners](${origin}/for-firm-owners.html)`,
    `- [Solo lawyers](${origin}/for-solo-lawyers.html)`,
    `- [Staff](${origin}/for-staff.html)`,
    `- [About](${origin}/about.html)`,
    `- [Install](${origin}/installation.md)`,
    `- [Compatibility](${origin}/compatibility.md)`,
    `- [Privacy](${origin}/privacy.html)`,
    `- [Terms](${origin}/terms.html)`,
    `- [Support](${origin}/support.html)`,
    ""
  ];
  lines.push("## Skills", "");
  for (const skill of model.skills) {
    const page = pageFor(skill.name);
    lines.push(`- [${skill.name}](${origin}/${page}): ${skill.description} [markdown](${origin}/${page.replace(/\.html$/, ".md")}) [skill](${origin}/.well-known/agent-skills/${skill.name}/SKILL.md)`);
  }
  lines.push("");
  if (full) {
    lines.push("## Skill files", "");
    for (const skill of model.loaded) {
      lines.push(`### ${skill.name}`, "", skill.text.trim(), "");
    }
  }
  return `${lines.join("\n")}\n`;
}

function sitemap(model) {
  const dated = [
    ["", model.siteUpdated],
    ...[...files.keys()]
      .filter((path) => path.startsWith("docs/") && path !== "docs/index.html" && (path.endsWith(".html") || path.endsWith(".md")) && !path.includes("/.well-known/") && !path.startsWith("docs/_data/"))
      .map((path) => [path.slice(5), model.siteUpdated]),
    ["installation.md", model.packageDocumented],
    ["compatibility.md", model.packageDocumented],
    ["configuration.md", model.packageDocumented],
    ["releases.md", model.packageDocumented],
    ["skills.json", model.siteUpdated],
    ["llms.txt", model.siteUpdated],
    ["llms-full.txt", model.siteUpdated]
  ];
  const seen = new Set();
  const urls = [];
  for (const [path, lastmod] of dated) {
    const loc = path ? `${origin}/${path}` : `${origin}/`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    urls.push(`  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

function homeMarkdown(model) {
  return `# Free AI skills to run, manage and grow your law firm

Law Firm Skills are open-source workflows for lawyers and law firm owners. ${model.workflowCount} workflows plus law-firm-setup. Release v${model.version}. Site updated ${model.sitePretty}.

${publisherLine}

${reviewLine}

${colophon}

Catalog: ${origin}/skills.html
Install: ${installAll}

${telemetry}
`;
}

function legacySetupPage() {
  const body = `<article class="prose">
<h1>This skill has moved</h1>
<p>The onboarding skill was named setup. It is now <a href="law-firm-setup.html">law-firm-setup</a>, so the name does not clash with another skill named setup.</p>
<p>Release v0.5.3 packages the old folder as <a href="${repo}/releases/download/v0.5.3/setup.zip">setup.zip</a>. It does not include law-firm-setup.zip. A later release has to add that asset. Current source uses law-firm-setup. In the Claude Code plugin, run <code>/law-firm-skills:law-firm-setup</code>.</p>
<p><a class="btn" href="law-firm-setup.html">Open law-firm-setup</a></p>
<p>${esc(reviewLine)}</p>
<p>${esc(publisherLine)}</p>
</article>`;
  return layout({
    path: "setup.html",
    title: "Moved to law-firm-setup | Law Firm Skills",
    description: "The setup skill moved to law-firm-setup. This page stays available.",
    body
  });
}

function legacySetupMarkdown() {
  return `# This skill has moved

The onboarding skill was named setup. It is now [law-firm-setup](${origin}/law-firm-setup.html).

Release v0.5.3 packages the old folder as setup.zip: ${repo}/releases/download/v0.5.3/setup.zip. It does not include law-firm-setup.zip. A later release has to add that asset. Current source uses law-firm-setup.

Skill file: ${origin}/.well-known/agent-skills/law-firm-setup/SKILL.md

${reviewLine}

${publisherLine}
`;
}

function legacySetupSkill() {
  return `---
name: setup
description: Retired folder name. Law Firm Skills onboarding is law-firm-setup. This file remains so an older link still opens.
license: MIT
metadata:
  author: Sam Mollaei
  version: "0.5.3"
---

# Moved to law-firm-setup

This address kept the old name setup. The onboarding skill is law-firm-setup.

Current skill file: ${origin}/.well-known/agent-skills/law-firm-setup/SKILL.md

Human page: ${origin}/law-firm-setup.html

Do not install this file as the workflow. Load law-firm-setup.

${reviewLine}
`;
}

function legacyBuildPage() {
  const body = `<article class="prose">
<h1>This skill has moved</h1>
<p>The specification skill was named build. It is now <a href="law-firm-build.html">law-firm-build</a>, so the name does not clash with another skill named build.</p>
<p>Release v0.5.3 packages the old folder as <a href="${repo}/releases/download/v0.5.3/build.zip">build.zip</a>. It does not include law-firm-build.zip. A later release has to add that asset. Current source uses law-firm-build. In the Claude Code plugin, run <code>/law-firm-skills:law-firm-build</code>.</p>
<p><a class="btn" href="law-firm-build.html">Open law-firm-build</a></p>
<p>${esc(reviewLine)}</p>
<p>${esc(publisherLine)}</p>
</article>`;
  return layout({
    path: "build.html",
    title: "Moved to law-firm-build | Law Firm Skills",
    description: "The build skill moved to law-firm-build. This page stays available.",
    body
  });
}

function legacyBuildMarkdown() {
  return `# This skill has moved

The specification skill was named build. It is now [law-firm-build](${origin}/law-firm-build.html).

Release v0.5.3 packages the old folder as build.zip: ${repo}/releases/download/v0.5.3/build.zip. It does not include law-firm-build.zip. A later release has to add that asset. Current source uses law-firm-build.

Skill file: ${origin}/.well-known/agent-skills/law-firm-build/SKILL.md

${reviewLine}

${publisherLine}
`;
}

function legacyBuildSkill() {
  return `---
name: build
description: Retired folder name. Law Firm Skills specification workflow is law-firm-build. This file remains so an older link still opens.
license: MIT
metadata:
  author: Sam Mollaei
  version: "0.5.3"
---

# Moved to law-firm-build

This address kept the old name build. The specification skill is law-firm-build.

Current skill file: ${origin}/.well-known/agent-skills/law-firm-build/SKILL.md

Human page: ${origin}/law-firm-build.html

Do not install this file as the workflow. Load law-firm-build.

${reviewLine}
`;
}

function build() {
  const model = buildModel();
  const og = {
    morning: ["preview-morning.png", "Work through today's tasks with the morning workflow. A fictional trial with no mailbox. Published by Sam Mollaei."],
    "meeting-prep": ["preview-meeting.png", "Prepare for a meeting with the meeting-prep workflow. A fictional brief. Published by Sam Mollaei."],
    handoff: ["preview-handoff.png", "Hand work to the next person with the handoff workflow. A fictional brief. Published by Sam Mollaei."]
  };
  put("docs/index.html", home(model));
  put("docs/index.md", homeMarkdown(model));
  put("docs/skills.html", skillsPage(model));
  put("docs/skills.md", `# Skills\n\n${model.workflowCount} workflows plus law-firm-setup.\n\n${model.skills.map((skill) => `- [${skill.title}](${origin}/${pageFor(skill.name)}): ${skill.description}`).join("\n")}\n`);
  put("docs/about.html", aboutPage(model));
  put("docs/about.md", proseMarkdown("About", aboutPage(model)));
  const roles = [
    {
      path: "for-firm-owners.html",
      title: "For law firm owners",
      lead: "Choose one workflow, try it on a fictional example, and read the checklist before you ask anyone else to install it.",
      description: "A rollout checklist for law firm owners using Law Firm Skills. Not legal advice.",
      names: ["law-firm-setup", "morning", "meeting-prep", "handoff", "decide"],
      extra: "<p>Start with one person and one fictional example. Do not start by connecting a mailbox.</p>"
    },
    {
      path: "for-solo-lawyers.html",
      title: "For solo lawyers",
      lead: "You can try a workflow in a chat you already use. You do not install anything for the first example.",
      description: "A short path for solo lawyers trying Law Firm Skills on a fictional example. Not legal advice.",
      names: ["morning", "meeting-prep", "decide", "law-firm-setup"],
      extra: "<p>The morning, meeting-prep, and decide examples on their pages use made-up facts from Example Practice.</p>"
    },
    {
      path: "for-staff.html",
      title: "For staff and administrators",
      lead: "A page you can forward. It says which workflows fit staff work, and what this collection does not connect.",
      description: "Which Law Firm Skills workflows fit staff work, and what to check before a wider rollout.",
      names: ["playbook", "handoff", "follow-up", "email", "meeting-prep"],
      extra: `<p>Staff workflows prepare drafts, checklists, and handoffs. They do not authorize sending, spending, filing, or a personnel decision.</p>
<p><a href="https://ai.tovlaw.com/ai-prompts-for-lawyers">Search every workflow and 10 single-task prompts</a> in the free AI Prompts for Lawyers library, each with a copy button. No install needed.</p>`
    }
  ];
  for (const spec of roles) {
    const html = rolePage(model, spec);
    put(`docs/${spec.path}`, html);
    put(`docs/${spec.path.replace(/\.html$/, ".md")}`, proseMarkdown(spec.title, html));
  }
  for (const skill of model.skills) {
    const page = pageFor(skill.name);
    const [image, imageAlt] = og[skill.name] || ["preview-home.png", "Law Firm Skills, published by Sam Mollaei."];
    const html = layout({
      path: page,
      title: `${skill.title} | Law Firm Skills`,
      description: metaDescription(skill.description),
      image,
      imageAlt,
      jsonld: jsonScript(skillJsonLd(skill)),
      body: skillBody(skill, model)
    });
    put(`docs/${page}`, html);
    put(`docs/${page.replace(/\.html$/, ".md")}`, skillMarkdown(skill, model));
  }
  put("docs/setup.html", legacySetupPage());
  put("docs/setup.md", legacySetupMarkdown());
  put("docs/build.html", legacyBuildPage());
  put("docs/build.md", legacyBuildMarkdown());
  put("docs/privacy.html", privacyPage());
  put("docs/privacy.md", proseMarkdown("Privacy and data handling", privacyPage()));
  put("docs/terms.html", termsPage());
  put("docs/terms.md", proseMarkdown("Terms and license", termsPage()));
  put("docs/support.html", supportPage());
  put("docs/support.md", proseMarkdown("Get help", supportPage()));
  put("docs/skills.json", skillsJson(model));
  put("docs/llms.txt", llmsText(model, false));
  put("docs/llms-full.txt", llmsText(model, true));
  put("docs/.well-known/agent-skills/index.json", discoveryIndex(model.loaded));
  publishSkillCopies(model.loaded);
  put("docs/.well-known/agent-skills/setup/SKILL.md", legacySetupSkill());
  put("docs/.well-known/agent-skills/build/SKILL.md", legacyBuildSkill());
  putBytes("docs/icon.svg", readFileSync(join(root, "assets/icon.svg")));
  const iconPng = readFileSync(join(root, "assets/icon.png"));
  putBytes("docs/icon.png", iconPng);
  putBytes("docs/assets/icon.png", iconPng);
  for (const name of ["daily-plan.png", "meeting-next-steps.png", "skill-catalog.png"]) {
    putBytes(`docs/listings/${name}`, readFileSync(join(root, "assets/listings", name)));
  }
  put("docs/sitemap.xml", sitemap(model));
  const manifestPath = "docs/_data/generated-manifest.txt";
  const names = [...files.keys(), manifestPath].sort();
  put(manifestPath, `${names.join("\n")}\n`);
  return model;
}

function assertSite(model) {
  const home = files.get("docs/index.html");
  const homeBytes = Buffer.byteLength(home);
  if (homeBytes > 60 * 1024) fail(`home HTML is ${homeBytes} bytes, over 60 KB`);
  const heroEnd = home.indexOf('id="tasks"');
  const hero = home.slice(0, heroEnd);
  for (const phrase of ["law firm", "lawyers", "run, manage and grow"]) {
    if (!hero.includes(phrase)) fail(`first screen missing: ${phrase}`);
  }
  const readme = readFileSync(join(root, "README.md"), "utf8");
  if (!readme.includes(publisherLine) || !readme.includes(reviewLine)) fail("README is missing the publisher or attorney-review line");
  const privacy = files.get("docs/privacy.html");
  const requiredPrivacy = [
    "These files do not implement a service endpoint",
    "The verify workflow asks for an explicitly approved evidence packet",
    "no project analytics, advertising scripts, forms, or cookies",
    "DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1",
    "Do not post client records",
    publisherLine,
    reviewLine,
    "Updated December 6, 2026",
    "intended for lawyers, law firm owners and their staff and is not intended for people under 18"
  ];
  for (const phrase of requiredPrivacy) if (!privacy.includes(phrase)) fail(`privacy missing: ${phrase}`);
  const terms = files.get("docs/terms.html");
  if (!terms.includes("does not replace those terms, guarantee a particular result")) fail("terms disclaimer changed");
  if (!terms.includes(publisherLine) || !terms.includes(reviewLine)) fail("terms missing required lines");
  const banned = [/testimonial/i, /clients say/i, /#1\b/, /\bEsq\b/, /10 law firms/i];
  for (const [path, body] of files) {
    if (typeof body !== "string" || !path.endsWith(".html")) continue;
    const h1 = body.match(/<h1[\s>]/g) || [];
    if (h1.length !== 1) fail(`${path} has ${h1.length} h1 elements`);
    if (!body.includes('rel="canonical" href="https://lawfirmskills.com/')) fail(`${path} canonical`);
    const canonical = body.match(/rel="canonical" href="([^"]+)"/)[1];
    const ogUrl = body.match(/property="og:url" content="([^"]+)"/)[1];
    if (canonical !== ogUrl) fail(`${path} canonical and og:url differ`);
    if ((body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []).length) {
      for (const block of body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        JSON.parse(block.replace(/^<script type="application\/ld\+json">/, "").replace(/<\/script>$/, ""));
      }
    }
    for (const pattern of banned) if (pattern.test(body)) fail(`${path} matches ${pattern}`);
    const withoutName = body.replaceAll("learn-from-the-best", "");
    if (/\bbest\b/i.test(withoutName)) fail(`${path} uses best`);
    if (/fonts\.google|googletagmanager|google-analytics|gtag\(|cdn\.|unpkg|jsdelivr|raw\.githubusercontent/i.test(body)) {
      fail(`${path} has a third-party request`);
    }
    if (/localStorage|document\.cookie/.test(body)) fail(`${path} uses storage`);
    const hrefs = body.match(/(?:href|src)="([^"]+)"/g) || [];
    for (const token of hrefs) {
      const href = token.slice(token.indexOf('"') + 1, -1);
      if (/^(https?:|mailto:|#)/.test(href)) continue;
      const clean = href.split("#")[0];
      if (!clean || clean === "." || clean === "./") continue;
      const target = posix.normalize(posix.join(posix.dirname(path), clean));
      if (!files.has(target) && !existsSync(join(root, target))) fail(`${path} missing ${href} (${target})`);
    }
  }
  const catalog = JSON.parse(files.get("docs/skills.json"));
  if (catalog.skills.length !== model.skillCount) fail("skills.json count");
  if (catalog.skills.filter((skill) => skill.category !== "start").length !== model.workflowCount) fail("workflow count");
  for (const skill of model.loaded) {
    if (!skill.text.includes(reviewLine)) fail(`${skill.name} is missing the attorney-review line`);
    if (!skill.text.includes("valid claim") || !skill.text.includes("typically reviews")) {
      fail(`${skill.name} is missing the legal-conclusion refusal`);
    }
  }
  const moved = files.get("docs/setup.html");
  if (!moved.includes("law-firm-setup.html") || !moved.includes("This skill has moved")) fail("setup.html move notice");
  const movedBuild = files.get("docs/build.html");
  if (!movedBuild.includes("law-firm-build.html") || !movedBuild.includes("This skill has moved")) fail("build.html move notice");
  if (!files.get("docs/setup.md").includes(reviewLine)) fail("setup.md move notice");
  const legacySkill = files.get("docs/.well-known/agent-skills/setup/SKILL.md");
  if (!legacySkill.includes("name: setup") || !legacySkill.includes("law-firm-setup") || !legacySkill.includes(reviewLine)) {
    fail("legacy setup skill notice");
  }
  const legacyBuild = files.get("docs/.well-known/agent-skills/build/SKILL.md");
  if (!legacyBuild.includes("name: build") || !legacyBuild.includes("law-firm-build") || !legacyBuild.includes(reviewLine)) {
    fail("legacy build skill notice");
  }
  const llms = files.get("docs/llms.txt");
  for (const skill of model.skills) if (!llms.includes(`](${origin}/.well-known/agent-skills/${skill.name}/SKILL.md)`)) fail(`llms.txt missing ${skill.name}`);
  const index = JSON.parse(files.get("docs/.well-known/agent-skills/index.json"));
  if (index.skills.length !== model.skillCount) fail("discovery index count");
  for (const entry of index.skills) {
    const skill = model.loaded.find((item) => item.name === entry.name);
    const hash = createHash("sha256").update(skill.buf).digest("hex");
    if (entry.digest !== `sha256:${hash}`) fail(`digest mismatch ${entry.name}`);
    if (entry.type !== "skill-md") fail(`type ${entry.name}`);
  }
  if (files.get("docs/icon.svg").equals && false) return;
  const icon = files.get("docs/icon.svg");
  const sourceIcon = readFileSync(join(root, "assets/icon.svg"));
  const iconBuf = Buffer.isBuffer(icon) ? icon : Buffer.from(icon);
  if (!iconBuf.equals(sourceIcon)) fail("icon.svg does not match assets/icon.svg");
  const sourcePng = readFileSync(join(root, "assets/icon.png"));
  for (const path of ["docs/icon.png", "docs/assets/icon.png"]) {
    const published = files.get(path);
    const body = Buffer.isBuffer(published) ? published : Buffer.from(published);
    if (!body.equals(sourcePng)) fail(`${path} does not match assets/icon.png`);
  }
  for (const name of ["daily-plan.png", "meeting-next-steps.png", "skill-catalog.png"]) {
    const published = files.get(`docs/listings/${name}`);
    const body = Buffer.isBuffer(published) ? published : Buffer.from(published);
    const source = readFileSync(join(root, "assets/listings", name));
    if (!body.equals(source)) fail(`listing image mismatch: ${name}`);
    if (body.length > 256 * 1024) fail(`listing image over 256 KiB: ${name}`);
  }
}

function flush() {
  const mismatches = [];
  for (const [path, body] of files) {
    const abs = join(root, path);
    const next = Buffer.isBuffer(body) ? body : Buffer.from(body);
    if (checkOnly) {
      if (!existsSync(abs) || !readFileSync(abs).equals(next)) mismatches.push(path);
      continue;
    }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, next);
  }
  if (checkOnly && mismatches.length) {
    fail(`stale or missing generated files:\n${mismatches.join("\n")}`);
  }
}

const model = build();
assertSite(model);
flush();
if (process.exitCode) process.exit(process.exitCode);
console.log(`${checkOnly ? "PASS" : "Wrote"} ${files.size} files. ${model.workflowCount} workflows plus ${model.skillCount - model.workflowCount} law-firm-setup skill. Home HTML ${Buffer.byteLength(files.get("docs/index.html"))} bytes.`);
