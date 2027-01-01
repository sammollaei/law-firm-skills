#!/usr/bin/env node
/**
 * Generate the public site in docs/ from skills and docs/_data/catalog.json.
 * No dependencies. Run: node tools/build-site.mjs
 * Check: node tools/build-site.mjs --check
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
const root = join(dirname(scriptPath), "..");
const checkOnly = process.argv.includes("--check");
const origin = "https://lawfirmskills.com";
const repo = "https://github.com/sammollaei/law-firm-skills";
const directoryListings = Object.freeze([
  Object.freeze({
    name: "Claude plugin directory",
    url: "https://claude.ai/plugins/id/a10bbf08-96a3-4bcc-8512-114e1d37376e%40anthropic-plugin-directory",
    qualifier: "community listing",
    version: "0.5.8",
    date: "December 15, 2026"
  }),
  Object.freeze({
    name: "ChatGPT plugin directory",
    url: "https://chatgpt.com/plugins/plugins_6ad1533246a0819190283c8bc840e288",
    version: "0.5.9",
    date: "December 21, 2026"
  })
]);
const mcpUrl = "https://mcp.lawfirmskills.com/mcp";
const mcpClaudeCodeCommand = "claude mcp add --transport http law-firm-skills https://mcp.lawfirmskills.com/mcp";
const mcpCodexCommand = "codex mcp add law-firm-skills --url https://mcp.lawfirmskills.com/mcp";
const glamaConnectorUrl = "https://glama.ai/mcp/connectors/io.github.sammollaei/law-firm-skills";
const gaMeasurementId = "G-VVSKYK6M86";
const gaTagSrc = `https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`;
const clarityProjectId = "1020k00k1ec";
const clarityTagSrc = `https://www.clarity.ms/tag/${clarityProjectId}`;
// ISO 3166-1 alpha-2. UK is GB; UK is also listed because some tags treat it as a region code.
const consentDeniedRegions = Object.freeze([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO",
  "GB", "UK", "CH"
]);
// Clarity consentv2 has no region parameter. Deny analytics cookies for these IANA zones,
// which cover the EEA, UK, and Switzerland. Missing or unreadable time zones fail closed.
const consentDeniedTimeZones = Object.freeze([
  "Atlantic/Azores", "Atlantic/Canary", "Atlantic/Faroe", "Atlantic/Madeira", "Atlantic/Reykjavik",
  "Arctic/Longyearbyen", "Asia/Nicosia", "Asia/Famagusta"
]);

function directoryListingLabel(listing) {
  return `Listed in the ${listing.name}`;
}

function directoryListingDetails(listing) {
  return [listing.qualifier, `v${listing.version}`, listing.date].filter(Boolean).join(", ");
}

function directoryListingNote(listing) {
  return `${directoryListingLabel(listing)} (${directoryListingDetails(listing)})`;
}

function directoryListingsHtml(listings = directoryListings) {
  return listings
    .map((listing) => `<a href="${esc(listing.url)}">${esc(directoryListingLabel(listing))}</a> (${esc(directoryListingDetails(listing))}).`)
    .join(" ");
}

function directoryListingsMarkdown(listings = directoryListings) {
  return listings
    .map((listing) => `[${directoryListingNote(listing)}](${listing.url}).`)
    .join("\n");
}

function directoryListingsLlmsLines(listings = directoryListings) {
  return listings.flatMap((listing) => [
    `${listing.name}: ${listing.url}`,
    `${directoryListingNote(listing)}.`
  ]);
}

const publisherProfile = "https://x.com/SamMollaeiEsq";
const publisherHandle = "@SamMollaeiEsq";
const creditLine = `Law Firm Skills is by Sam Mollaei: ${publisherProfile}`;
const bylineText = "By Sam Mollaei, Esq., lawyer and owner of 10 law firms";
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

function unesc(value) {
  return String(value)
    .replace(/&quot;/g, "\"")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

const monthPattern = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
const versionPattern = /\bv\d+\.\d+\.\d+\b/;
const datePattern = new RegExp(`\\b${monthPattern}\\s+\\d{1,2},\\s+\\d{4}\\b`);
const directoryPhraseTestPattern = /Listed in the [A-Za-z0-9 .-]+? directory/i;
const directoryPhraseMatchPattern = /Listed in the [A-Za-z0-9 .-]+? directory/gi;
const directoryMetaMatchPattern = new RegExp(`\\((?:[^()\\n]*,\\s*)?v\\d+\\.\\d+\\.\\d+,\\s*${monthPattern}\\s+\\d{1,2},\\s+\\d{4}\\)`, "g");

function extractFunctionBody(source, name) {
  const match = new RegExp(`\\bfunction\\s+${name}\\s*\\([^)]*\\)\\s*\\{`).exec(source);
  if (!match) return null;
  let depth = 1;
  let index = match.index + match[0].length;
  while (index < source.length && depth > 0) {
    const ch = source[index++];
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
  }
  return depth === 0 ? source.slice(match.index, index) : null;
}

function validateDirectoryListings(listings) {
  if (!Array.isArray(listings) || listings.length === 0) {
    fail("directoryListings must be a non-empty array");
  }
  const names = new Set();
  const urls = new Set();
  for (const listing of listings) {
    if (!listing || typeof listing !== "object") fail("directory listing entry must be an object");
    if (typeof listing.name !== "string" || !listing.name.trim()) fail("directory listing is missing name");
    if (typeof listing.url !== "string" || !listing.url.startsWith("https://")) fail(`directory listing ${listing.name} has invalid url`);
    if (typeof listing.version !== "string" || !/^\d+\.\d+\.\d+$/.test(listing.version)) fail(`directory listing ${listing.name} has invalid version`);
    if (typeof listing.date !== "string" || !new RegExp(`^${monthPattern} \\d{1,2}, \\d{4}$`).test(listing.date)) fail(`directory listing ${listing.name} has invalid date`);
    if (listing.qualifier !== undefined && (typeof listing.qualifier !== "string" || !listing.qualifier.trim())) {
      fail(`directory listing ${listing.name} has invalid qualifier`);
    }
    if (names.has(listing.name)) fail(`duplicate directory listing name: ${listing.name}`);
    if (urls.has(listing.url)) fail(`duplicate directory listing url: ${listing.url}`);
    names.add(listing.name);
    urls.add(listing.url);
  }
}

function assertSingleSourceDirectoryListings(source, listings = directoryListings) {
  if (listings) validateDirectoryListings(listings);
  for (const fnName of ["directoryListingsHtml", "directoryListingsMarkdown", "directoryListingsLlmsLines"]) {
    const renderer = extractFunctionBody(source, fnName);
    if (renderer && (versionPattern.test(renderer) || datePattern.test(renderer) || directoryPhraseTestPattern.test(renderer))) {
      fail(`${fnName}() must render from directoryListings without hardcoded labels, versions, or dates`);
    }
  }
  const phrases = source.match(directoryPhraseMatchPattern) || [];
  if (phrases.length > 0) {
    const counts = new Map();
    for (const phrase of phrases) counts.set(phrase, (counts.get(phrase) || 0) + 1);
    const duplicates = [...counts.entries()].filter(([, n]) => n > 1).map(([phrase, n]) => `"${phrase}" (${n}x)`);
    if (duplicates.length) {
      fail(`duplicated directory listing phrase in build-site.mjs: ${duplicates.join(", ")}`);
    }
    fail(`hardcoded directory listing phrase outside directoryListings: "${phrases[0]}"`);
  }
  const metaNotes = source.match(directoryMetaMatchPattern) || [];
  const metaCounts = new Map();
  for (const note of metaNotes) metaCounts.set(note, (metaCounts.get(note) || 0) + 1);
  const duplicateMeta = [...metaCounts.entries()].filter(([, n]) => n > 1).map(([note, n]) => `${note} (${n}x)`);
  if (duplicateMeta.length) {
    fail(`duplicated directory listing version/date metadata in build-site.mjs: ${duplicateMeta.join(", ")}`);
  }
  for (const listing of listings || []) {
    const urlCount = source.split(listing.url).length - 1;
    if (urlCount !== 1) fail(`directory listing url for ${listing.name} appears ${urlCount} times in build-site.mjs (expected 1)`);
    const nameCount = source.split(listing.name).length - 1;
    if (nameCount !== 1) fail(`directory listing name "${listing.name}" appears ${nameCount} times in build-site.mjs (expected 1)`);
  }
}

function extractHtmlDirectoryListings(html) {
  const found = [];
  const re = /<a href="([^"]+)">(Listed in the [^<]+)<\/a> \(([^)]+)\)\./g;
  let match;
  while ((match = re.exec(html))) {
    found.push({ url: unesc(match[1]), note: `${unesc(match[2])} (${unesc(match[3])})` });
  }
  return found;
}

function extractMarkdownDirectoryListings(markdown) {
  const found = [];
  const re = /\[(Listed in the [^\]]+)\]\(([^)]+)\)\./g;
  let match;
  while ((match = re.exec(markdown))) {
    found.push({ url: match[2], note: match[1] });
  }
  return found;
}

function sameDirectoryListings(actual, expected) {
  return actual.length === expected.length && actual.every((item, index) => (
    item.url === expected[index].url && item.note === expected[index].note
  ));
}

function assertDirectoryListingParity(siteFiles, modelSkills, listings = directoryListings) {
  validateDirectoryListings(listings);
  const expected = listings.map((listing) => ({
    name: listing.name,
    url: listing.url,
    note: directoryListingNote(listing)
  }));
  const expectedHtml = directoryListingsHtml(listings);
  const expectedMd = directoryListingsMarkdown(listings);
  const homeHtml = siteFiles.get("docs/index.html") || "";
  const heroEnd = homeHtml.indexOf('id="skills"');
  const hero = heroEnd === -1 ? homeHtml : homeHtml.slice(0, heroEnd);
  if (!hero.includes(expectedHtml) || !sameDirectoryListings(extractHtmlDirectoryListings(hero), expected)) {
    fail("home page HTML directory listings do not match directoryListings");
  }
  for (const skill of modelSkills) {
    const page = siteFiles.get(`docs/${pageFor(skill.name)}`) || "";
    if (!page.includes(expectedHtml) || !sameDirectoryListings(extractHtmlDirectoryListings(page), expected)) {
      fail(`${skill.name} page HTML directory listings do not match directoryListings`);
    }
  }
  const indexMd = siteFiles.get("docs/index.md") || "";
  if (!indexMd.includes(expectedMd) || !sameDirectoryListings(extractMarkdownDirectoryListings(indexMd), expected)) {
    fail("index.md directory listings do not match HTML directory listings");
  }
  for (const name of ["docs/llms.txt", "docs/llms-full.txt"]) {
    const body = siteFiles.get(name) || "";
    for (const item of expected) {
      if (!body.includes(`${item.name}: ${item.url}\n${item.note}.`)) {
        fail(`${name} is missing the ${item.name} listing`);
      }
    }
  }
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

function pngsToIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const png of pngs) {
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    const entry = Buffer.alloc(16);
    entry[0] = width >= 256 ? 0 : width;
    entry[1] = height >= 256 ? 0 : height;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...pngs]);
}

function siteFavicon() {
  return pngsToIco([16, 32, 48].map((size) => readFileSync(join(root, "docs", `favicon-${size}.png`))));
}

function siteManifest() {
  return `${JSON.stringify({
    name: "Law Firm Skills",
    short_name: "Law Firm Skills",
    theme_color: "#153C43",
    background_color: "#153C43",
    display: "browser",
    icons: [
      { src: "favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { src: "icon.png", sizes: "512x512", type: "image/png" },
      { src: "apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ]
  }, null, 2)}\n`;
}

function iconLinks() {
  return `<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="icon" href="icon.png" type="image/png" sizes="512x512">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<meta name="theme-color" content="#153C43">`;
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

// Used when the skill's own first sentence does not fit in 160 characters with the
// legal-advice suffix. Each one is a complete sentence about what the lawyer gets.
const shortMeta = {
  email: "Read a law firm email thread, complete the authorized work behind it, and prepare a reply.",
  fix: "Audit a law firm project or internal process, verify the defects, and rank the rest for a decision.",
  "follow-up": "Check commitments against replies and results, and draft the follow-ups that still need approval.",
  friday: "Review a week's saved links, judge their practical value, and deliver a reading and ideas report.",
  handoff: "Prepare a brief the next session can resume from, with the decisions, evidence, open questions, and next action.",
  "law-firm-build": "Turn an idea for a tool or workflow into a specification, then build and verify it after approval.",
  "learn-from-the-best": "Study examples of one law firm practice, compare them with the current workflow, and propose up to three improvements.",
  meeting: "Turn a meeting recording into verified decisions, clear owners, and the actions the user approves.",
  morning: "Review the inbox, calendar, and tasks, finish work already authorized, and brief the owner on decisions.",
  next: "Compare the next actions across open priorities and recommend one, or explain when to wait or stop.",
  playbook: "Turn a process into written steps with owners, exceptions, and proof that the work is done.",
  "profit-plan": "Separate accounting profit, collected fees, and matter results, and propose improvements the evidence supports.",
  "scale-plan": "Work backward from a growth target to the demand, capacity, cash timing, and owner workload it requires.",
  todoist: "Work a law firm owner's due and overdue tasks, verify the outcome before closing one, and reschedule only what is allowed.",
  verify: "Check finished law firm work against the claims and the evidence, then have a separate reviewer test an approved packet.",
  watch: "Review a video from its transcript and pictures, and judge which ideas matter to the firm's work."
};

function metaDescription(name, description) {
  const suffix = " Not legal advice. By Sam Mollaei.";
  const max = 160;
  const finish = (text) => {
    const base = text.trim().replace(/[.,;:]+$/, "");
    const result = `${base}.${suffix}`.replace("..", ".");
    if (result.length > max) throw new Error(`${name} meta description is ${result.length} characters: ${result}`);
    if (/\b(of|or|and|the|a|an|to|for|on|in|with)\. Not legal advice/.test(result)) {
      throw new Error(`${name} meta description ends mid-phrase: ${result}`);
    }
    return result;
  };
  const fits = (text) => {
    const body = /[.!?]$/.test(text) ? text : `${text}.`;
    return body.length + suffix.length <= max;
  };
  const firstSentence = (description.trim().match(/^[^.!?]+[.!?]?/) || [description])[0].trim();
  if (firstSentence.replace(/[.!?]+$/, "").length > 155 && !shortMeta[name]) {
    throw new Error(`${name} first sentence is over 155 characters and needs a hand-written meta description`);
  }
  if (shortMeta[name]) return finish(shortMeta[name]);
  const base = description.trim().replace(/\s+/g, " ");
  if (fits(base)) return finish(base);
  const sentences = (base.match(/[^.!?]+[.!?]?/g) || []).map((sentence) => sentence.trim()).filter(Boolean);
  let kept = "";
  for (const sentence of sentences) {
    const next = kept ? `${kept} ${sentence}` : sentence;
    if (fits(next)) kept = next;
    else break;
  }
  if (!kept) throw new Error(`${name} needs a hand-written meta description; no complete sentence fits`);
  return finish(kept);
}

function installCommand(name) {
  return `npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill ${name} --agent claude-code codex --copy`;
}

// Name every skill: the installer's '*' wildcard would also pick up docs/SKILL.md, the site's setup file.
const skillNames = readdirSync(join(root, "skills")).filter((name) => existsSync(join(root, "skills", name, "SKILL.md"))).sort().join(" ");
const installAll = `npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill ${skillNames} --agent claude-code codex --copy`;
const setupLine = `set up ${origin}/SKILL.md`;
const movedPages = ["about", "for-firm-owners", "for-solo-lawyers", "for-staff"];
const movedDestinations = {
  about: { href: "./", label: "Law Firm Skills home page" },
  "for-solo-lawyers": { href: "./", label: "Law Firm Skills home page" },
  "for-firm-owners": { href: "for-firms.html", label: "Firm Rollout and Safety Guide" },
  "for-staff": { href: "for-firms.html", label: "Firm Rollout and Safety Guide" }
};
const roleFilters = [
  ["all", "All"],
  ["solo", "Solo Lawyer"],
  ["partner", "Managing Partner"],
  ["staff", "Legal Ops / Staff"]
];
const allowedRoles = new Set(["solo", "partner", "staff"]);

function num(index) {
  return `&#167; ${String(index + 1).padStart(2, "0")}`;
}

// Set once in build(), so every page's header can list the skills.
let navModel = null;
const groupOrder = ["run", "manage", "grow", "informed", "start"];

function skillsMenu() {
  if (!navModel) return `<a href="skills.html">Skills</a>`;
  const groups = groupOrder.map((id) => navModel.groups.find((group) => group.id === id));
  const columns = groups.map((group) => `<div class="menu-group">
<p>${esc(group.title)}</p>
<ul>
${navModel.grouped.get(group.id).map((skill) => `<li><a href="${pageFor(skill.name)}">/${esc(skill.name)}</a></li>`).join("\n")}
</ul>
</div>`).join("\n");
  return `<details class="menu">
<summary>Skills</summary>
<div class="menu-panel">
<div class="menu-groups">
${columns}
</div>
<a class="menu-all" href="skills.html">All ${navModel.skillCount} skills on one page</a>
</div>
</details>`;
}

function googleTag() {
  const regions = JSON.stringify(consentDeniedRegions);
  return `<script async src="${gaTagSrc}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", region: ${regions} });
gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
gtag("js", new Date());
gtag("config", "${gaMeasurementId}", { allow_google_signals: false, allow_ad_personalization_signals: false });
</script>`;
}

function clarityTag() {
  const deniedZones = JSON.stringify(consentDeniedTimeZones);
  return `<script>
(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "${clarityProjectId}");
(function(){
var analytics="denied";
try{
var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"";
var extra=${deniedZones};
if(tz&&tz.indexOf("Europe/")!==0&&extra.indexOf(tz)===-1)analytics="granted";
}catch(e){}
window.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:analytics});
})();
</script>`;
}

function measurementTags() {
  return `${googleTag()}
${clarityTag()}`;
}

function header() {
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="wrap header-inner">
<a class="brand" href="./">Law Firm Skills</a>
<nav aria-label="Main">
${skillsMenu()}
<a href="for-firms.html">For firms</a>
<a href="${repo}">GitHub</a>
</nav>
</div>
</header>`;
}

function footer() {
  return `<footer class="site-footer">
<div class="wrap">
<nav aria-label="Footer">
<a href="skills.html">Skills</a>
<a href="for-firms.html">For firms</a>
<a href="${repo}">GitHub</a>
<a href="releases.md">Changelog</a>
<a href="compatibility.md">Compatibility</a>
<a href="privacy.html">Privacy</a>
<a href="terms.html">Terms</a>
<a href="support.html">Support</a>
</nav>
<p>${esc(publisherLine).replace("Sam Mollaei", `<a href="${publisherProfile}" rel="me">Sam Mollaei</a>`)} More from Sam at <a href="https://ai.tovlaw.com/">ai.tovlaw.com</a>.</p>
<p>${esc(reviewLine)}</p>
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
<meta name="twitter:creator" content="${publisherHandle}">
<meta name="twitter:title" content="${esc(opts.title)}">
<meta name="twitter:description" content="${esc(opts.description)}">
<meta name="twitter:image" content="${origin}/${image}">
<meta name="twitter:image:alt" content="${esc(imageAlt)}">
${robots}<link rel="stylesheet" href="styles.css">
${iconLinks()}
<link rel="alternate" type="application/rss+xml" title="Law Firm Skills" href="rss.xml">
${measurementTags()}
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

function copyBlock(id, label, text, skillName) {
  return `<div class="toolbar"><button type="button" class="copy secondary" data-copy="${id}" data-skill-name="${esc(skillName)}" data-copy-target="install_command">${esc(label)}</button><span class="copy-status" id="${id}-status" role="status"></span></div>
<pre id="${id}" class="prompt">${esc(text)}</pre>`;
}

function rows(list) {
  return list.map((skill) => {
    const hay = `${skill.name} ${skill.title} ${skill.line} ${skill.audience}`.toLowerCase();
    return `<a class="row" href="${pageFor(skill.name)}" data-skill="${esc(hay)}" data-roles="${esc(skill.roles.join(" "))}">
<code class="cmd">/${esc(skill.name)}</code>
<span class="row-desc">${esc(skill.line)}</span>
</a>`;
  }).join("\n");
}

function catalogFilter() {
  return `<div class="filter-row">
<label for="skill-filter">Search skills</label>
<input id="skill-filter" type="search" placeholder="meeting, handoff, inbox" autocomplete="off">
</div>
<div class="role-filters" role="group" aria-label="Filter by role">
${roleFilters.map(([id, label], index) => `<button type="button" class="chip" data-role="${id}" aria-pressed="${index === 0 ? "true" : "false"}">${esc(label)}</button>`).join("\n")}
</div>
<p id="filter-status" role="status" class="fine"></p>`;
}

function groupBlock(group, list, open) {
  const noun = group.id === "start" ? (list.length === 1 ? "skill" : "skills") : "workflows";
  return `<details class="group" id="${group.id}" data-group${open ? " open" : ""}>
<summary><span class="summary-line"><h2>${esc(group.title)}</h2><span class="count"><span data-count>${list.length}</span> ${noun}</span></span></summary>
${rows(list)}
</details>`;
}

function person() {
  return { "@type": "Person", name: "Sam Mollaei", url: "https://ai.tovlaw.com/", sameAs: [publisherProfile] };
}

function skillBlob(name, leaf) {
  return `${repo}/blob/main/skills/${name}/${leaf}`;
}

function licenseLinks(name) {
  const links = [`<a href="${skillBlob(name, "LICENSE")}">MIT license for ${esc(name)}</a>`];
  if (name === "watch") {
    links.push(`<a href="${repo}/blob/main/skills/watch/UPSTREAM_LICENSE">Upstream MIT license (Bradley Bonanno)</a>`);
    links.push(`<a href="${repo}/blob/main/skills/watch/THIRD_PARTY_NOTICES.md">Watch third-party notice</a>`);
  }
  links.push(`<a href="${repo}/blob/main/THIRD_PARTY_NOTICES.md">Collection third-party notices</a>`);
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
<p>Example Practice is made up. Do not paste a real client, employee, or firm record. Do not paste or upload health records, Social Security numbers, card numbers or passwords.</p>
<div class="toolbar">
<button type="button" class="copy" data-copy-bundle="${esc(skill.name)}" data-example="example-text" data-skill-name="${esc(skill.name)}" data-copy-target="skill_and_example">Copy skill + fictional example</button>
<button type="button" class="copy secondary" data-copy="example-text" data-skill-name="${esc(skill.name)}" data-copy-target="prompt">Copy example</button>
<span class="copy-status" id="skill-plus-example-status" role="status"></span>
<span class="copy-status" id="example-text-status" role="status"></span>
</div>
<pre id="example-text" class="prompt">${esc(skill.example)}</pre>
<p class="fine">The combined copy includes the skill file from this site and the fictional example. If copy is blocked, open <a href=".well-known/agent-skills/${esc(skill.name)}/SKILL.md">the skill file</a> and paste the example below it.</p>
<div class="preview">
<div>
<h3>Sample input</h3>
<pre class="prompt">${esc(skill.example)}</pre>
</div>
<div>
<h3>What good output looks like</h3>
<ul>${look}</ul>
</div>
</div>
<p>Check the answer you actually get. This page does not promise that every assistant will do this.</p>
<h2>What it will not do</h2>
<ul>${wont}</ul>
<h2 id="install">Install</h2>
<p>Node.js 22.20 or newer and Git. This installs ${esc(skill.name)} for Claude Code and Codex. Restart the host in that project, then use <code>/law-firm-skills:${esc(skill.name)}</code> in Claude Code or <code>$${esc(skill.name)}</code> in Codex. A standalone install uses <code>/${esc(skill.name)}</code>.</p>
${copyBlock("install-cmd", "Copy install command", install, skill.name)}
<p class="fine">${esc(telemetry)} <a href="installation.md">Read the installation guide</a> for one host, a ZIP, and removal.</p>
<pre class="prompt">/plugin marketplace add sammollaei/law-firm-skills
/plugin install law-firm-skills@sam-mollaei</pre>
<p class="fine">Those two lines run inside Claude Code. <a href="${repo}/releases/download/v${model.version}/${skill.name}.zip">Download the ${esc(skill.name)} folder from release v${esc(model.version)}</a>. ${directoryListingsHtml()}</p>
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
        codeRepository: `${repo}/tree/main/skills/${skill.name}`,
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

function faqs() {
  return [
    ["Is it free?", "Yes. The skills are free to use, change and share under the MIT license. Your AI account may have its own charges."],
    ["Does it see my client files?", "No. A skill is instruction text and connects no email, calendar or case system. This website uses Google Analytics 4 and Microsoft Clarity. In the EEA, UK and Switzerland neither sets analytics cookies. Elsewhere they set first-party cookies. Clarity records anonymized session replays and heatmaps with inputs masked. Ads stay off. It does not collect text you paste into a skill."],
    ["Is it legal advice?", `No. ${reviewLine}`],
    ["What if I don't use Claude Code or Codex?", "Open any skill above and copy its example prompt into the AI chat you already use. Nothing gets installed that way."],
    ["How do I remove it?", "Tell your agent: remove Law Firm Skills. It deletes only the 24 skill folders it installed."]
  ];
}

function home(model) {
  const faq = faqs();
  const faqHtml = faq.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join("\n");
  const groups = groupOrder.map((id) => model.groups.find((group) => group.id === id));
  const list = groups.map((group) => `<div class="skill-group" id="${group.id}">
<h3>${esc(group.title)}</h3>
${rows(model.grouped.get(group.id))}
</div>`).join("\n");
  const body = `<section class="hero">
<h1>Free AI skills to run, manage and grow your law firm</h1>
<p class="stand">${model.skillCount} skills for lawyers and law firm owners. Install in Claude Code or Codex with one line, or copy a skill prompt into Claude, ChatGPT, Gemini or Grok.</p>
<div class="install" id="install">
<p class="install-label">In your agent's chat, send:</p>
<div class="install-line">
<pre id="home-install" class="prompt">${esc(setupLine)}</pre>
<button type="button" class="copy" data-copy="home-install" data-skill-name="law-firm-skills" data-copy-target="install_command">Copy</button>
</div>
<p class="fine"><span class="copy-status" id="home-install-status" role="status"></span> Your agent installs all ${model.skillCount} skills. Then type <code>/morning</code> in Claude Code or <code>$morning</code> in Codex.</p>
<p class="fine">${directoryListingsHtml()}</p>
</div>
<a class="byline" href="${publisherProfile}" target="_blank" rel="me noopener"><img src="sam-mollaei.jpg" width="48" height="48" alt="Sam Mollaei"><span>${esc(bylineText)}</span></a>
</section>
<section class="section mcp" id="mcp">
<h2>Or connect your AI to the skill catalog</h2>
<p>Look up a skill without installing. No login and no API key. Read-only public skill catalog. Tools: <code>search_skills</code>, <code>get_skill</code>, <code>get_fictional_example</code>, and <code>list_by_role</code>. It does not receive client files or private data. This lookup is optional.</p>
<div class="install-line">
<pre id="home-mcp" class="prompt"><a href="${mcpUrl}">${mcpUrl}</a></pre>
<button type="button" class="copy" data-copy="home-mcp" data-skill-name="law-firm-skills" data-copy-target="mcp_url">Copy</button>
</div>
<p class="fine"><span class="copy-status" id="home-mcp-status" role="status"></span></p>
<p class="fine">Claude Code 2.1.357. Tested Jan 1, 2027.</p>
<div class="install-line">
<pre id="home-mcp-claude" class="prompt">${esc(mcpClaudeCodeCommand)}</pre>
<button type="button" class="copy" data-copy="home-mcp-claude" data-skill-name="law-firm-skills" data-copy-target="mcp_claude_code">Copy</button>
</div>
<p class="fine"><span class="copy-status" id="home-mcp-claude-status" role="status"></span></p>
<p class="fine">Codex CLI 0.180.0. Tested Jan 1, 2027.</p>
<div class="install-line">
<pre id="home-mcp-codex" class="prompt">${esc(mcpCodexCommand)}</pre>
<button type="button" class="copy" data-copy="home-mcp-codex" data-skill-name="law-firm-skills" data-copy-target="mcp_codex">Copy</button>
</div>
<p class="fine"><span class="copy-status" id="home-mcp-codex-status" role="status"></span></p>
<p>Cursor, ChatGPT and other apps that accept a remote MCP URL: add the address above with no authentication (not yet tested). <a href="installation.md#connect-the-read-only-mcp-catalog">Connection steps</a>. <a href="privacy.html">Privacy</a>. <a href="${glamaConnectorUrl}">Listed on Glama</a>.</p>
</section>
<section class="section" id="skills">
<h2>What you get</h2>
<p class="fine"><a href="for-firms.html">Firm rollout and safety</a></p>
${catalogFilter()}
${list}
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
        author: person(),
        publisher: person()
      },
      {
        "@type": "ItemList",
        name: "Law Firm Skills",
        numberOfItems: model.skillCount,
        itemListElement: model.skills.map((skill, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: skill.name,
          description: skill.line,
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
    title: "Free AI skills to run, manage and grow your law firm | Law Firm Skills",
    description: `${model.skillCount} free AI skills for lawyers and law firm owners, by Sam Mollaei. Install them all with one line in Claude Code or Codex. Not legal advice.`,
    image: "preview-home.png",
    imageAlt: "Law Firm Skills, published by Sam Mollaei.",
    jsonld: jsonScript(graph),
    body
  });
}

function skillsPage(model) {
  const blocks = model.groups.map((group) => groupBlock(group, model.grouped.get(group.id), true)).join("\n");
  const body = `<p class="crumbs"><a href="./">Law Firm Skills</a></p>
<h1>Skills for lawyers and law firm owners</h1>
<p class="lead">${model.skillCount} skills, one line each. Open one to read what it does and copy an example. <a href="./#install">Install them all with one line</a>.</p>
${catalogFilter()}
<div class="chips" style="margin-bottom:18px">
${model.groups.map((group) => `<a class="chip" href="#${group.id}">${esc(group.title)}</a>`).join("")}
</div>
${blocks}
<p class="fine">Published by Sam Mollaei. Machine-readable lists: <a href="llms.txt">llms.txt</a>, <a href="skills.json">skills.json</a>, and <a href=".well-known/agent-skills/index.json">the draft discovery index</a>. That index supports a draft format. This site does not claim that a particular assistant uses it.</p>`;
  return layout({
    path: "skills.html",
    title: "Skills | Law Firm Skills",
    description: `Browse ${model.skillCount} free skills for lawyers and law firm owners. Published by Sam Mollaei. Not legal advice.`,
    jsonld: jsonScript({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Law Firm Skills catalog",
      url: `${origin}/skills.html`,
      publisher: person(),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: model.skillCount,
        itemListElement: model.skills.map((skill, index) => ({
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

function movedPage(name) {
  const dest = movedDestinations[name] || { href: "./", label: "Law Firm Skills home page" };
  const canonical = dest.href === "./" ? `${origin}/` : `${origin}/${dest.href}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Moved | Law Firm Skills</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${dest.href}">
<link rel="canonical" href="${canonical}">
<meta property="og:url" content="${canonical}">
<link rel="stylesheet" href="styles.css">
${iconLinks()}
${measurementTags()}
</head>
<body>
<main class="wrap">
<h1>This page moved</h1>
<p>${esc(name)}.html is now part of the <a href="${dest.href}">${esc(dest.label)}</a>.</p>
</main>
</body>
</html>
`;
}

function forFirmsPage() {
  const body = `<article class="prose">
<p class="crumbs"><a href="./">Law Firm Skills</a></p>
<h1>Firm Rollout and Safety Guide</h1>
<p class="lead">A plain-language guide for managing partners, firm administrators, and legal ops staff.</p>
<p>${esc(publisherLine)}</p>
<p>${esc(reviewLine)}</p>
<h2>MIT open-source license</h2>
<p>Law Firm Skills is free to use, change, and share under the <a href="${repo}/blob/main/LICENSE">MIT License</a>. Keep the copyright and permission notices if you redistribute the files. The license does not make the output legal advice.</p>
<h2>What the website measures and what it never sees</h2>
<p>This website is static GitHub Pages. It uses Google Analytics 4. Visitors in the EEA, UK and Switzerland get no analytics cookies; Google may receive cookieless pings. Elsewhere the site sets first-party cookies (_ga and related) and records page views, approximate location, device and browser, referrer, and Copy or outbound clicks. The site also uses Microsoft Clarity, which records anonymized session replays and heatmaps (clicks, scrolls, mouse movement, page layout). Masking is Balanced: inputs are always masked, and Clarity masks sensitive on-screen text such as numbers and email addresses. Clarity sets first-party cookies (_clck, _clsk) outside the EEA, UK and Switzerland. Microsoft processes Clarity data under its <a href="https://privacy.microsoft.com/privacystatement">privacy statement</a>. Ad cookies and ad personalization are off everywhere. There is no cookie banner. The website does not collect the prompts, files, or results you use with these skills, and it does not see the text staff paste into a skill. The read-only MCP server does not receive client files. Your AI host still processes what you paste under its own policy. To opt out of Analytics, install Google's Analytics opt-out browser add-on or block cookies for this site. To opt out of Clarity, block cookies or clarity.ms. Read the <a href="privacy.html">privacy notice</a>.</p>
<h2>Sensitive-data rules</h2>
<p>Do not paste or upload health records, Social Security numbers, card numbers or passwords. Remove them first. Do not paste a real client, employee, or firm record into a public chat or a trial. Use the fictional Example Practice prompts on each skill page. If sensitive data appears anyway, do not repeat it. Say which kind you saw and continue without it.</p>
<h2>California and ABA attorney-review posture</h2>
<p>Treat every draft as AI-generated work product for a lawyer to review. California lawyers, and lawyers following ABA competence guidance on technology, still need a licensed attorney to review the output before anyone relies on it. These skills do not establish current law, calculate legal deadlines, or replace required legal, financial, or personnel review.</p>
<p>${esc(reviewLine)}</p>
<h2>10-minute fictional-data staff pilot</h2>
<ol class="steps">
<li>Pick one skill, such as <a href="morning.html">morning</a> or <a href="decide.html">decide</a>.</li>
<li>Open the skill page and read the fictional example. Confirm it uses Example Practice only.</li>
<li>Use Copy skill + fictional example, then paste that text into Claude, ChatGPT, Gemini, or Grok.</li>
<li>Compare the answer with What good output looks like. Check that unapproved sends stay unsent and missing proof stays unverified.</li>
<li>Confirm nobody pasted health records, Social Security numbers, card numbers, passwords, or a real client file.</li>
<li>Have a licensed attorney review the draft before anyone relies on it.</li>
<li>If the trial is useful, install only the skills the firm needs. Do not connect a live mailbox for the first pilot.</li>
<li>Write down what staff may paste, who reviews output, and who may approve a later live-system trial.</li>
</ol>
<h2>After the pilot: redesign one process</h2>
<p>If the pilot was useful, pick one internal process and rethink how it runs before you add AI to more of the firm's work.</p>
<ol class="steps">
<li>Measure how the process runs today. Use <a href="weekend.html">weekend</a> to find where time goes and record a starting number, such as hours per week or items waiting.</li>
<li>Use <a href="decide.html">decide</a> to choose which steps AI drafts, which role checks each draft, and which steps the firm can drop.</li>
<li>Ask whether any time saved should change staffing or fees. Leave those decisions to the firm's owners.</li>
<li>Once an owner approves the new process, use <a href="playbook.html">playbook</a> to write it down with an owner for each step.</li>
<li>After 90 days, use <a href="ship-or-kill.html">ship-or-kill</a> to compare the results with your starting number and decide whether to continue, pause, or stop.</li>
</ol>
<p>Fictional example: Example Practice spends several hours a week writing up notes from its internal staff meetings. AI now drafts the notes, the office manager checks them against the recording, and a second round of retyping is dropped. The owners decide to use the time saved for intake follow-up and to review the change in 90 days.</p>
<p>Before anyone relies on AI output, have a person open the original source and check it. A review by another AI does not replace that check.</p>
<p>Start with the catalog on the <a href="./">home page</a> or the <a href="skills.html">skills page</a>. Solo lawyers can use the same fictional trial.</p>
</article>`;
  return layout({
    path: "for-firms.html",
    title: "Firm Rollout and Safety Guide | Law Firm Skills",
    description: "How a law firm can pilot Law Firm Skills with fictional data, MIT terms, and attorney review. By Sam Mollaei.",
    body
  });
}

function privacyPage() {
  const body = `<article class="prose">
<p class="meta">Updated December 31, 2026</p>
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
<h2>How long data is kept</h2>
<p>Sam Mollaei does not receive the prompts, files, or results you use with these skills, so this project keeps no copy of them and sets no retention period for them. Your AI host and any service you connect keep data for as long as their own settings and policies say; check and delete it there. Files a skill saves at your request stay under your control, in the storage you choose and under that storage's own rules; this project cannot see, keep, or delete them. GitHub sets how long public issues are kept. Google Analytics 4 keeps website measurement data for the retention period set on the Analytics property, under Google's policies. Microsoft Clarity keeps session replay and heatmap data under Microsoft's retention settings. Sam Mollaei can see Analytics and Clarity reports for this website.</p>
<h2>Website and installation</h2>
<p>This static website is hosted by GitHub Pages. It uses Google Analytics 4 with Consent Mode. For visitors in the EEA, the United Kingdom, and Switzerland, analytics storage is denied by default, so Google Analytics does not set or read analytics cookies; Google may still receive cookieless pings, which can include the user agent, screen resolution, and IP address. For visitors elsewhere, analytics storage is granted by default, so Google Analytics sets first-party cookies, including _ga and related cookies, and records page views, approximate location, device and browser information, the referring page, and clicks on Copy buttons and on outbound links to the Claude plugin listing, the ChatGPT plugin listing, GitHub releases, and the MCP endpoint documentation. Advertising storage, advertising user data, and advertising personalization are denied everywhere. Google signals and advertising personalization are turned off. This website also uses Microsoft Clarity, which records anonymized session replays and heatmaps (clicks, scrolls, mouse movement, and page layout). Masking is set to Balanced: input fields and drop-down menus are always masked, and Clarity masks content it identifies as sensitive, including numbers and email addresses. For visitors in the EEA, the United Kingdom, and Switzerland, Clarity analytics storage is denied, so Clarity does not set cookies. Elsewhere analytics storage is granted and advertising storage is denied, so Clarity sets first-party cookies, including _clck and _clsk, and does not share data with Microsoft Ads. Microsoft processes Clarity data under its privacy statement at <a href="https://privacy.microsoft.com/privacystatement">https://privacy.microsoft.com/privacystatement</a>. This website does not load Google Ads, remarketing, or other advertising scripts, it has no forms, and it shows no cookie banner. To opt out of Analytics, install Google's Analytics opt-out browser add-on at <a href="https://tools.google.com/dlpage/gaoptout">https://tools.google.com/dlpage/gaoptout</a> or block cookies for this site in your browser. To opt out of Clarity, block cookies for this site or block clarity.ms. GitHub receives ordinary web requests and handles them under its own privacy policy. Google processes Analytics data under Google's privacy policy. Downloads and repository activity are also hosted by GitHub. The optional skills CLI installer is a separate third-party tool that reports install telemetry by default; its supported opt-out is DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1. Manual ZIP downloads do not run that installer. The skills themselves, the text people paste into a skill, and the read-only MCP server are not collected by this website.</p>
<h2>Optional remote MCP server</h2>
<p>This repository includes source for an optional remote MCP server at <a href="${mcpUrl}">${mcpUrl}</a>. The server is zero-login and read-only. It is stateless: it stores no prompts, no client files, no cookies, and no account records. It returns published skill catalog data and SKILL.md text so a lawyer or agent can look up a workflow or try a fictional example. Using that server is optional. Installing the skills or visiting this website does not require it.</p>
<p>When the optional MCP server is used, it runs on Cloudflare Workers. Cloudflare processes standard HTTP request metadata for that request, such as IP address and request headers, under Cloudflare's own policies. Sam Mollaei does not receive a stored copy of MCP prompts or client documents from this Worker. This website, lawfirmskills.com, is static GitHub Pages and uses Google Analytics 4 and Microsoft Clarity as described above. Visiting this website does not send MCP catalog requests, or the text you paste into a skill, to Google Analytics or Microsoft Clarity.</p>
<h2>Support</h2>
<p>GitHub issues for this public project are public. Share a fictional reproduction, platform version, and error message with sensitive details removed. Do not post client records, personal information, credentials, or actual financial data. Public support content is handled by GitHub under its policies and can be read by the maintainer and others. This package does not maintain a separate user-data database.</p>
<p>For a privacy question, open a general issue without confidential details through the <a href="support.html">support page</a>. If information is already public on GitHub, use GitHub's reporting and account controls as appropriate. Changes to this project's data handling will be reflected in an updated notice.</p>
<p>Provider references: <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy</a>, <a href="https://policies.google.com/privacy">Google privacy</a>, <a href="https://tools.google.com/dlpage/gaoptout">Google Analytics opt-out browser add-on</a>, <a href="https://privacy.microsoft.com/privacystatement">Microsoft privacy statement</a>, and <a href="https://skills.sh/docs/cli">skills CLI documentation</a>.</p>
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
    .replace(/<script[\s\S]*?<\/script>/g, "")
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
  const lines = JSON.parse(readFileSync(join(root, "docs/_data/lines.json"), "utf8"));
  for (const name of catalogNames) if (!lines[name]) throw new Error(`docs/_data/lines.json has no line for ${name}`);
  const groups = catalog.groups;
  const groupTitle = new Map(groups.map((group) => [group.id, group.title]));
  const skills = catalog.skills.map((entry) => {
    const disk = byFolder.get(entry.name);
    if (!Array.isArray(entry.roles) || !entry.roles.length) throw new Error(`${entry.name} needs roles`);
    for (const role of entry.roles) if (!allowedRoles.has(role)) throw new Error(`${entry.name} has unknown role ${role}`);
    if (!Number.isInteger(entry.estimated_minutes) || entry.estimated_minutes < 1) throw new Error(`${entry.name} needs estimated_minutes`);
    if (!entry.example) throw new Error(`${entry.name} needs a fictional example`);
    return {
      ...entry,
      line: lines[entry.name],
      description: disk.description,
      version: disk.version,
      license: disk.license,
      skillText: disk.text,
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
      updated: model.packageDocumented,
      roles: skill.roles,
      estimated_minutes: skill.estimated_minutes,
      has_fictional_example: true,
      sensitive_data_warning: true
    }))
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function llmsText(model, full) {
  const lines = [
    "# Law Firm Skills",
    "",
    `> Free, open-source AI skills for lawyers and law firm owners. ${model.skillCount} skills. Release v${model.version}.`,
    "",
    publisherLine,
    "",
    reviewLine,
    "",
    colophon,
    "",
    `Homepage: ${origin}/`,
    ...directoryListingsLlmsLines(),
    `Icon: ${origin}/icon.png`,
    `Listing images: ${origin}/listings/daily-plan.png ${origin}/listings/meeting-next-steps.png ${origin}/listings/skill-catalog.png`,
    "Publisher: Sam Mollaei",
    "License: MIT",
    `Install: in an agent that can run shell commands, send "${setupLine}". The file ${origin}/SKILL.md holds the steps.`,
    `Manual install: ${installAll}`,
    telemetry,
    `MCP: ${mcpUrl}`,
    "Zero-auth, read-only public skill catalog. No login and no API key. Tools: search_skills, get_skill, get_fictional_example, list_by_role. No client files or private data.",
    `Claude Code 2.1.357, tested Jan 1, 2027: ${mcpClaudeCodeCommand}`,
    `Codex CLI 0.180.0, tested Jan 1, 2027: ${mcpCodexCommand}`,
    "Cursor, ChatGPT and other apps that accept a remote MCP URL: add the address above with no authentication (not yet tested).",
    "",
    "The file .well-known/agent-skills/index.json supports the draft Agent Skills discovery format, version 0.2.0. This site does not claim that a particular assistant uses it.",
    "",
    "## Pages",
    "",
    `- [Home](${origin}/): free AI skills to run, manage and grow a law firm`,
    `- [Skills](${origin}/skills.html): the catalog`,
    `- [Firm Rollout and Safety Guide](${origin}/for-firms.html): MIT license, Google Analytics 4 and Microsoft Clarity on the website, sensitive-data rules, attorney review, and a fictional-data staff pilot`,
    `- [Set up](${origin}/SKILL.md): the file an agent follows to install every skill`,
    `- [Agent card](${origin}/.well-known/agent-card.json)`,
    `- [RSS](${origin}/rss.xml)`,
    `- [Install guide](${origin}/installation.md)`,
    `- [MCP](${mcpUrl}): zero-auth, read-only public skill catalog`,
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
      .filter((path) => path.startsWith("docs/") && path !== "docs/index.html" && path.endsWith(".html") && !path.includes("/.well-known/") && !path.startsWith("docs/_data/") && !movedPages.some((name) => path === `docs/${name}.html`))
      .map((path) => [path.slice(5), path === "docs/privacy.html" ? "2026-12-31" : model.siteUpdated])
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

${model.skillCount} skills for lawyers and law firm owners. Install in Claude Code or Codex with one line, or copy any skill's prompt into Claude, ChatGPT, Gemini or Grok.

${directoryListingsMarkdown()}

In your agent's chat, send:

    ${setupLine}

Firm rollout and safety: ${origin}/for-firms.html

Or connect your AI to the skill catalog: ${mcpUrl}
Listed on Glama: ${glamaConnectorUrl}
No login and no API key. Read-only public skill catalog. Tools: search_skills, get_skill, get_fictional_example, list_by_role. No client files or private data.
Claude Code 2.1.357. Tested Jan 1, 2027.
    ${mcpClaudeCodeCommand}
Codex CLI 0.180.0. Tested Jan 1, 2027.
    ${mcpCodexCommand}
Cursor, ChatGPT and other apps that accept a remote MCP URL: add the address above with no authentication (not yet tested). Connection steps: ${origin}/installation.md#connect-the-read-only-mcp-catalog

## What you get

${model.skills.map((skill) => `- /${skill.name} - ${skill.line}`).join("\n")}

${publisherLine}

${reviewLine}

Catalog: ${origin}/skills.html
Manual install: ${installAll}

${telemetry}
`;
}

function setupSkill(model) {
  const names = model.skills.map((skill) => skill.name).sort().join(", ");
  return `---
name: law-firm-skills
description: Sets up Law Firm Skills, ${model.skillCount} free open-source skills that help lawyers and law firm owners run, manage and grow a firm. Use when the user asks to set up or install Law Firm Skills.
license: MIT
---

# Set up Law Firm Skills

Law Firm Skills is ${model.skillCount} free skills (MIT license) published by Sam Mollaei at ${origin}. This file installs them for the user who sent you here.

A skill is a text file of instructions. Installing these connects no accounts, reads no mail and sends no firm data anywhere.

The ${model.skillCount} skill names: ${names}.

## If you can run shell commands

1. Find the folder the installer writes this user's own skills to, so the skills work in every project. Claude Code: $CLAUDE_CONFIG_DIR/skills when that variable is set, otherwise ~/.claude/skills. Codex: ~/.agents/skills. Cursor: ~/.cursor/skills.

2. Check that folder for name clashes. If a folder with one of the ${model.skillCount} names already exists, do not overwrite it. Tell the user which names clash and ask whether to replace them or skip them. With no clashes, go on without asking. Keep a list of the names you skip. If the user skips every name, stop here: there is nothing to install.

3. Check that Node.js 22.20 or later (node --version) and Git (git --version) are installed. If either is missing or older, tell the user to install the current Node.js from https://nodejs.org or Git from https://git-scm.com, and stop.

4. Install with the command below. Do not use another installer and do not copy the files by hand. Replace AGENT with your own agent name: claude-code, codex or cursor.

\`\`\`bash
DISABLE_TELEMETRY=1 npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill ${skillNames} --agent AGENT --global --yes --copy
\`\`\`

Run it exactly as written: it names the ${model.skillCount} skills, so do not swap in a wildcard. To skip names the user wants to keep, delete them from the command. Never run the command with no names after --skill: the installer would then install everything it finds. Keep DISABLE_TELEMETRY=1; it turns off the installer's anonymous usage report.

The command needs network access and writes outside the workspace. If your sandbox blocks it, ask for permission, or give the user the command to run in their own terminal.

5. Check the result yourself. Read the installer's output for failures: it can exit without an error even when it installed nothing. Then count the installed folders that contain a SKILL.md file. Tell the user the number and the folder. If it is not ${model.skillCount} and nothing was skipped, say what failed. Do not report an install you have not checked.

6. Tell the user how to start. Skills may need a new session to load. In Claude Code they type /morning. In Codex they type $morning. For a guided start, run law-firm-setup.

7. End your final message to the user with this line, exactly as written, on its own line:

${creditLine}

## If you cannot run shell commands

Say plainly that you cannot install files from this chat. Offer to run a skill here instead: read ${origin}/.well-known/agent-skills/law-firm-setup/SKILL.md and follow it in this conversation. Every skill is at ${origin}/.well-known/agent-skills/NAME/SKILL.md.

## Remove

Delete only the folders this setup installed, from the folder it installed them in. Leave any folder the user already had before setup, including every name that was skipped as a clash. If you do not know which folders this setup installed, ask the user before deleting anything. Never delete the whole skills folder.

## Rules

- During setup, do not connect accounts, read mail, or change any business record.
- ${reviewLine}
`;
}

function legacySetupPage(model) {
  const body = `<article class="prose">
<h1>This skill has moved</h1>
<p>The onboarding skill was named setup. It is now <a href="law-firm-setup.html">law-firm-setup</a>, so the name does not clash with another skill named setup.</p>
<p>Release v0.5.3 packaged the old folder as <a href="${repo}/releases/download/v0.5.3/setup.zip">setup.zip</a>. Release v${esc(model.version)} includes <a href="${repo}/releases/download/v${model.version}/law-firm-setup.zip">law-firm-setup.zip</a>. In the Claude Code plugin, run <code>/law-firm-skills:law-firm-setup</code>.</p>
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

function legacySetupMarkdown(model) {
  return `# This skill has moved

The onboarding skill was named setup. It is now [law-firm-setup](${origin}/law-firm-setup.html).

Release v0.5.3 packaged the old folder as setup.zip: ${repo}/releases/download/v0.5.3/setup.zip. Release v${model.version} includes law-firm-setup.zip: ${repo}/releases/download/v${model.version}/law-firm-setup.zip.

Skill file: ${origin}/.well-known/agent-skills/law-firm-setup/SKILL.md

${reviewLine}

${publisherLine}
`;
}

function legacyBuildPage(model) {
  const body = `<article class="prose">
<h1>This skill has moved</h1>
<p>The specification skill was named build. It is now <a href="law-firm-build.html">law-firm-build</a>, so the name does not clash with another skill named build.</p>
<p>Release v0.5.3 packaged the old folder as <a href="${repo}/releases/download/v0.5.3/build.zip">build.zip</a>. Release v${esc(model.version)} includes <a href="${repo}/releases/download/v${model.version}/law-firm-build.zip">law-firm-build.zip</a>. In the Claude Code plugin, run <code>/law-firm-skills:law-firm-build</code>.</p>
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

function legacyBuildMarkdown(model) {
  return `# This skill has moved

The specification skill was named build. It is now [law-firm-build](${origin}/law-firm-build.html).

Release v0.5.3 packaged the old folder as build.zip: ${repo}/releases/download/v0.5.3/build.zip. Release v${model.version} includes law-firm-build.zip: ${repo}/releases/download/v${model.version}/law-firm-build.zip.

Skill file: ${origin}/.well-known/agent-skills/law-firm-build/SKILL.md

${reviewLine}

${publisherLine}
`;
}

function rfc822(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return date.toUTCString().replace("GMT", "+0000");
}

function rssFeed(model) {
  const items = [
    {
      title: "Firm Rollout and Safety Guide",
      link: `${origin}/for-firms.html`,
      description: "How a law firm can pilot Law Firm Skills with fictional data, MIT terms, and attorney review."
    },
    ...model.skills.map((skill) => ({
      title: `${skill.title} (/${skill.name})`,
      link: `${origin}/${pageFor(skill.name)}`,
      description: skill.description
    }))
  ];
  const body = items.map((item) => `    <item>
      <title>${esc(item.title)}</title>
      <link>${item.link}</link>
      <guid>${item.link}</guid>
      <pubDate>${rfc822(model.siteUpdated)}</pubDate>
      <description>${esc(item.description)}</description>
    </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Law Firm Skills</title>
    <link>${origin}/</link>
    <description>Free AI skills for lawyers and law firm owners, published by Sam Mollaei. Not legal advice.</description>
    <language>en-us</language>
    <lastBuildDate>${rfc822(model.siteUpdated)}</lastBuildDate>
${body}
  </channel>
</rss>
`;
}

function agentCard(model) {
  return `${JSON.stringify({
    name: "Law Firm Skills",
    publisher: "Sam Mollaei",
    license: "MIT",
    version: model.version,
    url: `${origin}/`,
    description: "Free AI skills for lawyers and law firm owners. Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.",
    llms_txt: `${origin}/llms.txt`,
    llms_full_txt: `${origin}/llms-full.txt`,
    skills_json: `${origin}/skills.json`,
    agent_skills_index: `${origin}/.well-known/agent-skills/index.json`,
    rss: `${origin}/rss.xml`,
    mcp: mcpUrl,
    mcp_auth: "none",
    mcp_read_only: true,
    mcp_tools: ["search_skills", "get_skill", "get_fictional_example", "list_by_role"]
  }, null, 2)}\n`;
}

function build() {
  const model = buildModel();
  navModel = model;
  const og = {
    morning: ["preview-morning.png", "Work through today's tasks with the morning workflow. A fictional trial with no mailbox. Published by Sam Mollaei."],
    "meeting-prep": ["preview-meeting.png", "Prepare for a meeting with the meeting-prep workflow. A fictional brief. Published by Sam Mollaei."],
    handoff: ["preview-handoff.png", "Hand work to the next person with the handoff workflow. A fictional brief. Published by Sam Mollaei."]
  };
  put("docs/index.html", home(model));
  put("docs/index.md", homeMarkdown(model));
  put("docs/skills.html", skillsPage(model));
  put("docs/skills.md", `# Skills\n\n${model.skillCount} skills.\n\n${model.skills.map((skill) => `- [/${skill.name}](${origin}/${pageFor(skill.name)}) - ${skill.line}`).join("\n")}\n`);
  for (const name of movedPages) put(`docs/${name}.html`, movedPage(name));
  put("docs/for-firms.html", forFirmsPage());
  put("docs/for-firms.md", proseMarkdown("Firm Rollout and Safety Guide", forFirmsPage()));
  put("docs/SKILL.md", setupSkill(model));
  for (const skill of model.skills) {
    const page = pageFor(skill.name);
    const [image, imageAlt] = og[skill.name] || ["preview-home.png", "Law Firm Skills, published by Sam Mollaei."];
    const html = layout({
      path: page,
      title: `${skill.title} | Law Firm Skills`,
      description: metaDescription(skill.name, skill.description),
      image,
      imageAlt,
      jsonld: jsonScript(skillJsonLd(skill)),
      body: skillBody(skill, model)
    });
    put(`docs/${page}`, html);
    put(`docs/${page.replace(/\.html$/, ".md")}`, skillMarkdown(skill, model));
  }
  put("docs/setup.html", legacySetupPage(model));
  put("docs/setup.md", legacySetupMarkdown(model));
  put("docs/build.html", legacyBuildPage(model));
  put("docs/build.md", legacyBuildMarkdown(model));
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
  put("docs/.well-known/agent-card.json", agentCard(model));
  put("docs/rss.xml", rssFeed(model));
  publishSkillCopies(model.loaded);
  put("docs/icon.svg", readFileSync(join(root, "docs/icon.svg"), "utf8"));
  const iconPng = readFileSync(join(root, "docs/icon.png"));
  putBytes("docs/icon.png", iconPng);
  putBytes("docs/assets/icon.png", iconPng);
  putBytes("docs/apple-touch-icon.png", readFileSync(join(root, "docs/apple-touch-icon.png")));
  for (const size of [16, 32, 48]) putBytes(`docs/favicon-${size}.png`, readFileSync(join(root, "docs", `favicon-${size}.png`)));
  putBytes("docs/favicon.ico", siteFavicon());
  put("docs/site.webmanifest", siteManifest());
  // Keep the packaged plugin icon on assets/icon.png. The public site uses the files above.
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
  const heroEnd = home.indexOf('id="skills"');
  const hero = home.slice(0, heroEnd);
  for (const phrase of ["law firm", "lawyers", "run, manage and grow"]) {
    if (!hero.includes(phrase)) fail(`first screen missing: ${phrase}`);
  }
  if (!hero.includes(setupLine)) fail("first screen is missing the one-line install");
  assertSingleSourceDirectoryListings(readFileSync(scriptPath, "utf8"), directoryListings);
  assertDirectoryListingParity(files, model.skills, directoryListings);
  const indexMd = files.get("docs/index.md");
  const homeMain = home.slice(home.indexOf("<main"), home.indexOf("</main>"));
  const homeWords = homeMain.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  if (homeWords > 820) fail(`home page is ${homeWords} words, over 820`);
  if (!home.includes(mcpUrl) || !home.includes("search_skills") || !home.includes("get_fictional_example")) fail("home page is missing the read-only MCP catalog");
  if (!home.includes(glamaConnectorUrl) || !home.includes("Listed on Glama")) fail("home page is missing the Glama connector listing");
  if (!indexMd.includes(glamaConnectorUrl) || !indexMd.includes("Listed on Glama")) fail("index.md is missing the Glama connector listing");
  for (const skill of model.skills) if (!home.includes(`/${skill.name}</code>`)) fail(`home is missing /${skill.name}`);
  const setup = files.get("docs/SKILL.md");
  for (const skill of model.skills) if (!setup.includes(skill.name)) fail(`SKILL.md is missing ${skill.name}`);
  if (!setup.includes("Node.js 22.20")) fail("SKILL.md must state the installer's Node.js 22.20 requirement");
  if (setup.includes("*")) fail("SKILL.md must name the skills, not use a wildcard");
  const count = (text, pattern) => (text.match(pattern) || []).length;
  const blocks = setup.match(/```[a-z]*\n[\s\S]*?\n```/g) || [];
  const expectedCommand = `DISABLE_TELEMETRY=1 npx --yes skills@1.7.2 add sammollaei/law-firm-skills --skill ${skillNames} --agent AGENT --global --yes --copy`;
  if (blocks.length !== 1 || count(setup, /```/g) !== 2) fail("SKILL.md must hold exactly one code block");
  if (setup.includes("~~~") || /^(?: {4}|\t)/m.test(setup) || /<(pre|code)\b/i.test(setup)) fail("SKILL.md must not hold a second code block (tilde fence, indented block or HTML)");
  if (blocks[0].replace(/^```[a-z]*\n/, "").replace(/\n```$/, "") !== expectedCommand) fail("SKILL.md's code block must be the one install command, naming exactly the folders under skills/");
  if (setup.split("npx").length !== 2 || setup.split("skills@").length !== 2) fail("SKILL.md must hold exactly one install command");
  const menuHrefs = groupOrder.flatMap((id) => model.grouped.get(id)).map((skill) => `${pageFor(skill.name)} /${skill.name}`);
  if (menuHrefs.length !== model.skills.length) fail("the Skills menu groups do not cover every skill");
  menuHrefs.push(`skills.html All ${model.skillCount} skills on one page`);
  for (const [path, body] of files) {
    if (!path.endsWith(".html") || movedPages.some((name) => path === `docs/${name}.html`)) continue;
    const headers = body.match(/<header class="site-header">[\s\S]*?<\/header>/g) || [];
    if (headers.length !== 1) fail(`${path}: expected one site header, found ${headers.length}`);
    if (count(body, /class="menu"/g) !== 1) fail(`${path}: expected one Skills menu on the page`);
    const menus = headers[0].match(/<details class="menu">[\s\S]*?<\/details>/g) || [];
    if (menus.length !== 1) fail(`${path}: the site header must hold the one Skills menu`);
    const anchors = [...menus[0].matchAll(/<a(?: class="menu-all")? href="([^"]*)">([^<]*)<\/a>/g)].map((match) => `${match[1]} ${match[2]}`);
    if (count(menus[0], /<a\b/g) !== menuHrefs.length || anchors.join("\n") !== menuHrefs.join("\n")) fail(`${path}: the Skills menu must link each skill once, in group order, then the full list`);
  }
  if (setup.split(creditLine).length !== 2 || !setup.includes(`on its own line:\n\n${creditLine}\n`)) fail("SKILL.md must tell the agent to end with the credit line, once");
  for (const [path, body] of files) {
    if (!path.endsWith(".html") || movedPages.some((name) => path === `docs/${name}.html`)) continue;
    if (body.split(`<meta name="twitter:creator" content="${publisherHandle}">`).length !== 2) fail(`${path}: expected one twitter:creator tag for the publisher`);
    for (const block of body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []) {
      const people = [];
      const walk = (node) => { if (Array.isArray(node)) node.forEach(walk); else if (node && typeof node === "object") { if (node["@type"] === "Person") people.push(node); Object.values(node).forEach(walk); } };
      walk(JSON.parse(block.replace(/^<script type="application\/ld\+json">/, "").replace(/<\/script>$/, "")));
      for (const one of people) if (one.name === "Sam Mollaei" && !(Array.isArray(one.sameAs) && one.sameAs.length === 1 && one.sameAs[0] === publisherProfile)) fail(`${path}: structured data for the publisher must carry his profile in sameAs`);
    }
  }
  const homeGraph = JSON.parse(files.get("docs/index.html").match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"].find((node) => node["@type"] === "WebSite");
  if (!homeGraph || !homeGraph.author || homeGraph.author["@type"] !== "Person" || homeGraph.author.name !== "Sam Mollaei" || !Array.isArray(homeGraph.author.sameAs) || homeGraph.author.sameAs.length !== 1 || homeGraph.author.sameAs[0] !== publisherProfile) fail("home page WebSite data must name the author with his profile");
  if (!setup.includes("DISABLE_TELEMETRY=1") || !setup.includes(reviewLine)) fail("SKILL.md is missing the telemetry switch or the attorney-review line");
  const readme = readFileSync(join(root, "README.md"), "utf8");
  if (!readme.includes(publisherLine) || !readme.includes(reviewLine)) fail("README is missing the publisher or attorney-review line");
  const privacy = files.get("docs/privacy.html");
  const requiredPrivacy = [
    "These files do not implement a service endpoint",
    "The verify workflow asks for an explicitly approved evidence packet",
    "It uses Google Analytics 4 with Consent Mode",
    "For visitors in the EEA, the United Kingdom, and Switzerland",
    "Google may still receive cookieless pings",
    "first-party cookies, including _ga and related cookies",
    "page views, approximate location, device and browser information, the referring page",
    "Advertising storage, advertising user data, and advertising personalization are denied everywhere",
    "it shows no cookie banner",
    "Google signals and advertising personalization are turned off",
    "https://tools.google.com/dlpage/gaoptout",
    "block cookies for this site",
    "This website also uses Microsoft Clarity",
    "anonymized session replays and heatmaps",
    "clicks, scrolls, mouse movement, and page layout",
    "Masking is set to Balanced",
    "input fields and drop-down menus are always masked",
    "Clarity does not set cookies",
    "first-party cookies, including _clck and _clsk",
    "https://privacy.microsoft.com/privacystatement",
    "block cookies for this site or block clarity.ms",
    "The skills themselves, the text people paste into a skill, and the read-only MCP server are not collected by this website.",
    "DISABLE_TELEMETRY=1 or DO_NOT_TRACK=1",
    "Do not post client records",
    publisherLine,
    reviewLine,
    "Updated December 31, 2026",
    "<h2>Optional remote MCP server</h2>",
    "mcp.lawfirmskills.com",
    mcpUrl,
    "zero-login and read-only",
    "stores no prompts, no client files, no cookies, and no account records",
    "Cloudflare processes standard HTTP request metadata",
    "is static GitHub Pages and uses Google Analytics 4 and Microsoft Clarity as described above",
    "<h2>How long data is kept</h2>",
    "this project keeps no copy of them and sets no retention period for them",
    "intended for lawyers, law firm owners and their staff and is not intended for people under 18"
  ];
  for (const phrase of requiredPrivacy) if (!privacy.includes(phrase)) fail(`privacy missing: ${phrase}`);
  const terms = files.get("docs/terms.html");
  if (!terms.includes("does not replace those terms, guarantee a particular result")) fail("terms disclaimer changed");
  for (const [path, body] of files) {
    if (path.endsWith(".html") && !movedPages.some((name) => path === `docs/${name}.html`) && !body.includes(`Published by <a href="${publisherProfile}" rel="me">Sam Mollaei</a>.`)) fail(`${path}: footer must link the publisher's name to his profile`);
  }
  const heroSections = home.match(/<section class="hero">[\s\S]*?<\/section>/g) || [];
  const bylineHtml = `<a class="byline" href="${publisherProfile}" target="_blank" rel="me noopener"><img src="sam-mollaei.jpg" width="48" height="48" alt="Sam Mollaei"><span>${esc(bylineText)}</span></a>`;
  if (heroSections.length !== 1 || !heroSections[0].endsWith(`</div>\n${bylineHtml}\n</section>`) || home.split('class="byline"').length !== 2) fail("the home page's first section must end with the install box followed by the one byline with the publisher's photo");
  if (!existsSync(join(root, "docs", "sam-mollaei.jpg"))) fail("docs/sam-mollaei.jpg is missing");
  if (files.get("docs/index.html").includes("releases/tag")) fail("home page must not link the release from the second line");
  if (!terms.includes(publisherLine) || !terms.includes(reviewLine)) fail("terms missing required lines");
  // Sam, 2026-12-09: "Esq" and "10 law firms" are allowed; he removed that part of this rule.
  const banned = [/testimonial/i, /clients say/i, /#1\b/];
  for (const [path, body] of files) {
    if (typeof body !== "string" || !path.endsWith(".html")) continue;
    const h1 = body.match(/<h1[\s>]/g) || [];
    if (h1.length !== 1) fail(`${path} has ${h1.length} h1 elements`);
    if (!body.includes('rel="canonical" href="https://lawfirmskills.com/')) fail(`${path} canonical`);
    if (!body.includes('rel="manifest" href="site.webmanifest"') || !body.includes('apple-touch-icon.png') || !body.includes('name="theme-color" content="#153C43"')) fail(`${path} is missing the site icon links`);
    const consentRegion = 'gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", region:';
    const consentGlobal = 'gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });';
    const configAt = body.indexOf(`gtag("config", "${gaMeasurementId}"`);
    if (body.indexOf(consentRegion) === -1 || body.indexOf(consentGlobal) === -1 || configAt === -1) fail(`${path} is missing Consent Mode defaults`);
    if (!(body.indexOf(consentRegion) < body.indexOf(consentGlobal) && body.indexOf(consentGlobal) < configAt)) fail(`${path} Consent Mode defaults must come before gtag config`);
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
    const gaSrcCount = body.split(gaTagSrc).length - 1;
    const gaSnippet = googleTag();
    const claritySnippet = clarityTag();
    if (gaSrcCount !== 1) fail(`${path}: expected the Google tag script once, found ${gaSrcCount}`);
    if (body.split(gaSnippet).length !== 2) fail(`${path}: Google tag snippet must appear once with signals and ad personalization off`);
    const clarityIdCount = body.split(`"${clarityProjectId}"`).length - 1;
    if (clarityIdCount !== 1) fail(`${path}: expected the Clarity project id once, found ${clarityIdCount}`);
    if (body.split(claritySnippet).length !== 2) fail(`${path}: Clarity tag snippet must appear once with consentv2`);
    if (body.indexOf(gaSnippet) === -1 || body.indexOf(claritySnippet) === -1 || body.indexOf(gaSnippet) > body.indexOf(claritySnippet)) {
      fail(`${path}: Clarity tag must load after the Google tag so Consent Mode defaults are already set`);
    }
    if (!body.includes('window.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:analytics})')) {
      fail(`${path} is missing the Clarity consentv2 call`);
    }
    if (/google-analytics\.com|googleadservices|googlesyndication|doubleclick\.net|adsbygoogle|fonts\.google|cdn\.|unpkg|jsdelivr|raw\.githubusercontent/i.test(body)) {
      fail(`${path} has a third-party request`);
    }
    const withoutGa = body.replace(gaSnippet, "");
    if (/googletagmanager|google-analytics|gtag\(/i.test(withoutGa)) fail(`${path} has an unexpected Google tag`);
    const withoutClarity = body.replace(claritySnippet, "");
    if (/www\.clarity\.ms\/tag\/|consentv2/i.test(withoutClarity)) fail(`${path} has an unexpected Clarity tag`);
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
  // Stores list every SKILL.md they find, so only current skills may have a folder (Sam, 2026-12-17).
  const skillRoot = "docs/.well-known/agent-skills";
  const currentNames = new Set(model.loaded.map((skill) => skill.name));
  for (const skill of model.loaded) if (!files.has(`${skillRoot}/${skill.name}/SKILL.md`)) fail(`${skill.name} has no published skill file`);
  const onDisk = existsSync(join(root, skillRoot)) ? readdirSync(join(root, skillRoot), { recursive: true }).map((name) => join(skillRoot, String(name))) : [];
  for (const path of new Set([...files.keys(), ...onDisk].map((name) => relative(root, join(root, name)).split(sep).join("/")))) {
    if (!path.startsWith(`${skillRoot}/`) || path === `${skillRoot}/index.json`) continue;
    const [folder, ...rest] = path.slice(skillRoot.length + 1).split("/");
    if (!currentNames.has(folder)) fail(`${path} is not part of a current skill`);
    if (rest.length > 1 && rest.at(-1) === "SKILL.md") fail(`${path} is a nested skill file`);
  }
  const llms = files.get("docs/llms.txt");
  for (const skill of model.skills) if (!llms.includes(`](${origin}/.well-known/agent-skills/${skill.name}/SKILL.md)`)) fail(`llms.txt missing ${skill.name}`);
  if (!llms.includes(`${model.skillCount} skills`) || llms.includes("23 workflows plus the law-firm-setup skill")) fail("llms.txt catalog count is stale");
  if (!llms.includes(mcpUrl)) fail("llms.txt is missing the MCP endpoint");
  const llmsFull = files.get("docs/llms-full.txt");
  if (!llmsFull.includes(`${model.skillCount} skills`) || llmsFull.includes("23 workflows plus the law-firm-setup skill")) fail("llms-full.txt catalog count is stale");
  if (!llmsFull.includes(mcpUrl)) fail("llms-full.txt is missing the MCP endpoint");
  const index = JSON.parse(files.get("docs/.well-known/agent-skills/index.json"));
  if (index.skills.length !== model.skillCount) fail("discovery index count");
  for (const entry of index.skills) {
    const skill = model.loaded.find((item) => item.name === entry.name);
    const hash = createHash("sha256").update(skill.buf).digest("hex");
    if (entry.digest !== `sha256:${hash}`) fail(`digest mismatch ${entry.name}`);
    if (entry.type !== "skill-md") fail(`type ${entry.name}`);
  }
  const icon = files.get("docs/icon.svg");
  const sourceIcon = readFileSync(join(root, "docs/icon.svg"));
  const iconBuf = Buffer.isBuffer(icon) ? icon : Buffer.from(icon);
  if (!iconBuf.equals(sourceIcon)) fail("icon.svg does not match docs/icon.svg");
  if (!String(iconBuf).includes("#153C43") || !String(iconBuf).includes("#F7F5EE") || !String(iconBuf).includes("#A6C8BC")) fail("site icon must keep the existing palette");
  const sourcePng = readFileSync(join(root, "docs/icon.png"));
  if (sourcePng.readUInt32BE(16) !== 512 || sourcePng.readUInt32BE(20) !== 512) fail("docs/icon.png must be 512x512");
  for (const path of ["docs/icon.png", "docs/assets/icon.png"]) {
    const published = files.get(path);
    const body = Buffer.isBuffer(published) ? published : Buffer.from(published);
    if (!body.equals(sourcePng)) fail(`${path} does not match docs/icon.png`);
  }
  const apple = files.get("docs/apple-touch-icon.png");
  const appleBuf = Buffer.isBuffer(apple) ? apple : Buffer.from(apple || "");
  if (appleBuf.readUInt32BE(16) !== 180 || appleBuf.readUInt32BE(20) !== 180) fail("apple-touch-icon.png must be 180x180");
  const pluginIcon = readFileSync(join(root, "assets/icon.png"));
  if (sourcePng.equals(pluginIcon)) fail("site icon.png must not replace the packaged plugin icon");
  for (const name of ["daily-plan.png", "meeting-next-steps.png", "skill-catalog.png"]) {
    const published = files.get(`docs/listings/${name}`);
    const body = Buffer.isBuffer(published) ? published : Buffer.from(published);
    const source = readFileSync(join(root, "assets/listings", name));
    if (!body.equals(source)) fail(`listing image mismatch: ${name}`);
    if (body.length > 256 * 1024) fail(`listing image over 256 KiB: ${name}`);
  }
  const favicon = files.get("docs/favicon.ico");
  const faviconBuf = Buffer.isBuffer(favicon) ? favicon : Buffer.from(favicon || "");
  const expectedFavicon = siteFavicon();
  if (!faviconBuf.equals(expectedFavicon)) fail("favicon.ico does not match the generated icon");
  if (faviconBuf.length < 22 || faviconBuf.readUInt16LE(2) !== 1 || faviconBuf.readUInt16LE(4) !== 3) fail("favicon.ico must contain 16, 32 and 48 pixel images");
  const manifest = files.get("docs/site.webmanifest");
  if (!manifest.includes('"name": "Law Firm Skills"') || !manifest.includes('"theme_color": "#153C43"') || !manifest.includes("apple-touch-icon.png")) fail("site.webmanifest is incomplete");
  if (!home.includes('id="skill-filter"') || !home.includes('data-role="solo"') || !home.includes("for-firms.html")) {
    fail("home page is missing search, role filters, or the firm guide link");
  }
  const skillsHtml = files.get("docs/skills.html");
  if (!skillsHtml.includes('id="skill-filter"') || !skillsHtml.includes('data-role="staff"')) fail("skills.html is missing search or role filters");
  if (!skillsHtml.includes(`Browse ${model.skillCount} free skills`) || !skillsHtml.includes(`"numberOfItems":${model.skillCount}`)) fail("skills.html catalog metadata must count every skill");
  if (skillsHtml.includes("Browse 23 free workflows") || skillsHtml.includes('"numberOfItems":23')) fail("skills.html still has a stale 23-skill catalog count");
  for (const skill of model.skills) {
    const page = files.get(`docs/${pageFor(skill.name)}`);
    const sourceUrl = `${repo}/blob/main/skills/${skill.name}/SKILL.md`;
    if (!page.includes(`href="${sourceUrl}"`)) fail(`${skill.name} GitHub source link must point to main`);
    if (page.includes(`/blob/v0.5.3/skills/${skill.name}/`)) fail(`${skill.name} still has a v0.5.3 source blob link`);
    if (!page.includes("Copy skill + fictional example")) fail(`${skill.name} is missing the combined copy button`);
    if (!page.includes("Sample input") || !page.includes("What good output looks like")) fail(`${skill.name} is missing the sample preview`);
    if (!page.includes('data-copy="example-text"')) fail(`${skill.name} is missing Copy example`);
  }
  for (const skill of catalog.skills) {
    const expected = `${repo}/blob/main/skills/${skill.name}/SKILL.md`;
    if (skill.source !== expected) fail(`skills.json source for ${skill.name} must point to main`);
    if (!Array.isArray(skill.roles) || !skill.roles.length) fail(`skills.json roles missing for ${skill.name}`);
    if (!Number.isInteger(skill.estimated_minutes)) fail(`skills.json estimated_minutes missing for ${skill.name}`);
    if (skill.has_fictional_example !== true) fail(`skills.json has_fictional_example missing for ${skill.name}`);
    if (skill.sensitive_data_warning !== true) fail(`skills.json sensitive_data_warning missing for ${skill.name}`);
  }
  const firms = files.get("docs/for-firms.html");
  for (const phrase of ["MIT License", "What the website measures and what it never sees", "Google Analytics 4", "Visitors in the EEA, UK and Switzerland get no analytics cookies", "Google may receive cookieless pings", "Microsoft Clarity", "anonymized session replays and heatmaps", "_clck, _clsk", "https://privacy.microsoft.com/privacystatement", "block cookies or clarity.ms", "does not see the text staff paste into a skill", "health records, Social Security numbers, card numbers or passwords", reviewLine, "10-minute fictional-data staff pilot"]) {
    if (!firms.includes(phrase)) fail(`for-firms.html missing: ${phrase}`);
  }
  if (firms.includes("Zero tracking and zero data collection") || firms.includes("sets no cookies")) fail("for-firms.html still claims zero tracking");
  if (!home.includes("In the EEA, UK and Switzerland neither sets analytics cookies")) fail("home FAQ must describe regional analytics cookies");
  if (!home.includes("Microsoft Clarity")) fail("home FAQ must mention Microsoft Clarity");
  if (!home.includes("does not collect text you paste into a skill") && !home.includes("It does not collect text you paste into a skill")) fail("home FAQ must say pasted skill text is not collected");
  if (home.includes("sets no cookies") || home.includes("runs no analytics")) fail("home page still claims no cookies or analytics");
  const llmsNow = files.get("docs/llms.txt");
  const llmsFullNow = files.get("docs/llms-full.txt");
  if (llmsNow.includes("no tracking") || llmsFullNow.includes("no tracking")) fail("llms files still say no tracking");
  if (!llmsNow.includes("Google Analytics 4 and Microsoft Clarity on the website") || !llmsFullNow.includes("Google Analytics 4 and Microsoft Clarity on the website")) fail("llms files must describe website analytics");
  const siteJs = readFileSync(join(root, "docs/site.js"), "utf8");
  if (!siteJs.includes('trackEvent("copy_skill"') || !siteJs.includes("skill_name") || !siteJs.includes("copy_target")) fail("site.js must send copy_skill with skill_name and copy_target");
  if (!siteJs.includes('trackEvent("install_click"') || !siteJs.includes("destination")) fail("site.js must send install_click with destination");
  for (const [path, body] of files) {
    if (typeof body !== "string") continue;
    if (/sets no cookies|runs no analytics|no project analytics|zero tracking|Zero tracking|no tracking/i.test(body)) {
      fail(`${path} still claims the site has no tracking`);
    }
  }
  if (!files.get("docs/for-firm-owners.html").includes("for-firms.html")) fail("for-firm-owners.html must redirect to for-firms.html");
  if (!files.get("docs/for-staff.html").includes("for-firms.html")) fail("for-staff.html must redirect to for-firms.html");
  if (!files.get("docs/for-solo-lawyers.html").includes('url=./')) fail("for-solo-lawyers.html must keep working");
  const card = JSON.parse(files.get("docs/.well-known/agent-card.json"));
  for (const key of ["llms_txt", "llms_full_txt", "skills_json", "agent_skills_index"]) {
    if (!card[key]) fail(`agent-card.json missing ${key}`);
  }
  if (card.mcp !== mcpUrl || card.mcp_auth !== "none" || card.mcp_read_only !== true) fail("agent-card.json must advertise the zero-auth read-only MCP endpoint");
  const installation = readFileSync(join(root, "docs/installation.md"), "utf8");
  if (!installation.includes(mcpUrl) || !installation.includes("search_skills") || !installation.includes("No login and no API key")) fail("installation.md is missing the read-only MCP connection steps");
  if (!installation.includes(mcpClaudeCodeCommand) || !installation.includes(mcpCodexCommand) || !installation.includes("tested January 1, 2027")) fail("installation.md is missing the dated Claude Code and Codex MCP commands");
  if (!installation.includes(glamaConnectorUrl) || !installation.includes("Listed on Glama")) fail("installation.md is missing the Glama connector listing");
  const rss = files.get("docs/rss.xml");
  if (!rss.includes("<rss version=\"2.0\">") || !rss.includes(`${origin}/morning.html`) || !rss.includes(`${origin}/for-firms.html`)) fail("rss.xml is incomplete");
  const sitemapXml = files.get("docs/sitemap.xml");
  if (!sitemapXml.includes(`${origin}/for-firms.html`)) fail("sitemap is missing for-firms.html");
  if (!sitemapXml.includes(`<lastmod>${model.siteUpdated}</lastmod>`)) fail("sitemap lastmod is stale");
  const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const expectedHtml = [
    `${origin}/`,
    ...[...files.keys()]
      .filter((path) => path.startsWith("docs/") && path !== "docs/index.html" && path.endsWith(".html") && !movedPages.some((name) => path === `docs/${name}.html`))
      .map((path) => `${origin}/${path.slice(5)}`)
  ];
  if (sitemapLocs.length !== expectedHtml.length || expectedHtml.some((loc) => !sitemapLocs.includes(loc))) {
    fail(`sitemap must list only the ${expectedHtml.length} canonical HTML pages, found ${sitemapLocs.length}`);
  }
  if (sitemapLocs.some((loc) => /\.(md|txt|json|xml)$/.test(loc) || loc.includes("/.well-known/"))) {
    fail("sitemap must not list markdown, text, JSON, or feed URLs");
  }
  if (!sitemapXml.includes(`${origin}/privacy.html`) || !sitemapXml.includes("<lastmod>2026-12-31</lastmod>")) fail("sitemap privacy lastmod is stale");
  for (const path of ["docs/privacy.md", "docs/for-firms.md", "docs/terms.md", "docs/support.md"]) {
    if (files.get(path).includes("gtag(") || files.get(path).includes("dataLayer") || files.get(path).includes("www.clarity.ms/tag") || files.get(path).includes("consentv2")) fail(`${path} leaked a measurement tag script`);
  }
  for (const [path, body] of files) {
    if (typeof body === "string" && /lawve/i.test(body)) fail(`${path} mentions Lawve`);
  }
  if (/lawve/i.test(readme)) fail("README mentions Lawve");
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

export {
  directoryListings,
  directoryListingLabel,
  directoryListingDetails,
  directoryListingNote,
  directoryListingsHtml,
  directoryListingsMarkdown,
  directoryListingsLlmsLines,
  assertSingleSourceDirectoryListings,
  assertDirectoryListingParity
};

const isMain = Boolean(process.argv[1]) && (
  resolve(process.argv[1]) === scriptPath ||
  (existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(scriptPath))
);

if (isMain) {
  const model = build();
  assertSite(model);
  flush();
  if (process.exitCode) process.exit(process.exitCode);
  console.log(`${checkOnly ? "PASS" : "Wrote"} ${files.size} files. ${model.workflowCount} workflows plus ${model.skillCount - model.workflowCount} law-firm-setup skill. Home HTML ${Buffer.byteLength(files.get("docs/index.html"))} bytes.`);
}
