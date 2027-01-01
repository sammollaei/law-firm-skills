import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  assertDirectoryListingParity,
  assertSingleSourceDirectoryListings,
  directoryListingNote,
  directoryListings,
  directoryListingsHtml,
  directoryListingsLlmsLines,
  directoryListingsMarkdown
} from "./build-site.mjs";

const toolsDir = dirname(fileURLToPath(import.meta.url));
const buildSitePath = join(toolsDir, "build-site.mjs");
const buildSiteSource = readFileSync(buildSitePath, "utf8");

describe("directory listings single source", () => {
  test("HTML, Markdown, and llms renderers all derive from the same listings input", () => {
    const sample = [
      {
        name: "Alpha plugin directory",
        url: "https://example.com/alpha?id=1&ref=site",
        qualifier: "community listing",
        version: "1.2.3",
        date: "January 10, 2027"
      },
      {
        name: "Beta plugin directory",
        url: "https://example.com/beta",
        version: "1.2.3",
        date: "January 10, 2027"
      }
    ];

    const html = directoryListingsHtml(sample);
    const md = directoryListingsMarkdown(sample);
    const llms = directoryListingsLlmsLines(sample);

    assert.equal(
      html,
      '<a href="https://example.com/alpha?id=1&amp;ref=site">Listed in the Alpha plugin directory</a> (community listing, v1.2.3, January 10, 2027). <a href="https://example.com/beta">Listed in the Beta plugin directory</a> (v1.2.3, January 10, 2027).'
    );
    assert.equal(
      md,
      [
        "[Listed in the Alpha plugin directory (community listing, v1.2.3, January 10, 2027)](https://example.com/alpha?id=1&ref=site).",
        "[Listed in the Beta plugin directory (v1.2.3, January 10, 2027)](https://example.com/beta)."
      ].join("\n")
    );
    assert.deepEqual(llms, [
      "Alpha plugin directory: https://example.com/alpha?id=1&ref=site",
      "Listed in the Alpha plugin directory (community listing, v1.2.3, January 10, 2027).",
      "Beta plugin directory: https://example.com/beta",
      "Listed in the Beta plugin directory (v1.2.3, January 10, 2027)."
    ]);
    assert.equal(
      directoryListingNote(sample[0]),
      "Listed in the Alpha plugin directory (community listing, v1.2.3, January 10, 2027)"
    );
  });

  test("current build-site.mjs passes the single-source guardrail", () => {
    assert.doesNotThrow(() => {
      assertSingleSourceDirectoryListings(buildSiteSource, directoryListings);
    });
  });

  test("catches PR #18 (9fd6f9c) style duplication in directoryListingsHtml()", () => {
    const duplicatedSource = `
const claudeDirectoryUrl = "https://claude.ai/plugins/id/example";
const claudeDirectoryNote = "Listed in the Claude plugin directory (community listing, v0.5.8, December 15, 2026)";
const chatgptDirectoryUrl = "https://chatgpt.com/plugins/example";
const chatgptDirectoryNote = "Listed in the ChatGPT plugin directory (v0.5.9, December 21, 2026)";

function directoryListingsHtml() {
  return \`<a href="\${claudeDirectoryUrl}">Listed in the Claude plugin directory</a> (community listing, v0.5.8, December 15, 2026). <a href="\${chatgptDirectoryUrl}">Listed in the ChatGPT plugin directory</a> (v0.5.9, December 21, 2026).\`;
}
`;
    assert.throws(
      () => assertSingleSourceDirectoryListings(duplicatedSource, null),
      /directoryListingsHtml\(\) must render from directoryListings without hardcoded labels, versions, or dates/
    );
  });

  test("catches inline duplicated directory copy outside directoryListingsHtml()", () => {
    const inlineDuplicatedSource = `
const note = "Listed in the Claude plugin directory (community listing, v0.5.8, December 15, 2026)";
function hero() {
  return "<p><a href=\\"https://claude.ai/example\\">Listed in the Claude plugin directory</a> (community listing, v0.5.8, December 15, 2026).</p>";
}
`;
    assert.throws(
      () => assertSingleSourceDirectoryListings(inlineDuplicatedSource, null),
      /duplicated directory listing phrase/
    );
  });

  test("catches duplicated version/date metadata even without the standard label", () => {
    const duplicatedMetaSource = `
const a = "(v0.5.9, December 21, 2026)";
const b = "(v0.5.9, December 21, 2026)";
`;
    assert.throws(
      () => assertSingleSourceDirectoryListings(duplicatedMetaSource, null),
      /duplicated directory listing version\/date metadata/
    );
  });

  test("catches repeated listing names or URLs outside directoryListings", () => {
    const repeatedNameSource = `
const directoryListings = [
  { name: "Claude plugin directory", url: "https://example.com/claude", version: "0.5.8", date: "December 15, 2026" }
];
const extra = "Claude plugin directory";
`;
    assert.throws(
      () => assertSingleSourceDirectoryListings(repeatedNameSource, [
        { name: "Claude plugin directory", url: "https://example.com/claude", version: "0.5.8", date: "December 15, 2026" }
      ]),
      /directory listing name "Claude plugin directory" appears 2 times/
    );
  });

  test("allows multiple directories to share a version and date inside directoryListings", () => {
    const sharedDateSource = `
const directoryListings = Object.freeze([
  Object.freeze({
    name: "Claude plugin directory",
    url: "https://example.com/claude",
    version: "0.6.0",
    date: "January 10, 2027"
  }),
  Object.freeze({
    name: "ChatGPT plugin directory",
    url: "https://example.com/chatgpt",
    version: "0.6.0",
    date: "January 10, 2027"
  })
]);
function directoryListingsHtml(listings = directoryListings) {
  return listings.map((listing) => listing.url).join(" ");
}
`;
    assert.doesNotThrow(() => {
      assertSingleSourceDirectoryListings(sharedDateSource, [
        { name: "Claude plugin directory", url: "https://example.com/claude", version: "0.6.0", date: "January 10, 2027" },
        { name: "ChatGPT plugin directory", url: "https://example.com/chatgpt", version: "0.6.0", date: "January 10, 2027" }
      ]);
    });
  });

  test("assertDirectoryListingParity catches HTML, Markdown, and llms drift", () => {
    const listings = [
      {
        name: "Claude plugin directory",
        url: "https://example.com/claude?a=1&b=2",
        qualifier: "community listing",
        version: "0.5.8",
        date: "December 15, 2026"
      },
      {
        name: "ChatGPT plugin directory",
        url: "https://example.com/chatgpt",
        version: "0.5.9",
        date: "December 21, 2026"
      }
    ];
    const skills = [{ name: "morning" }];
    const makeFiles = () => new Map([
      ["docs/index.html", `<section>${directoryListingsHtml(listings)}</section><section id="skills"></section>`],
      ["docs/morning.html", `<p>${directoryListingsHtml(listings)}</p>`],
      ["docs/index.md", `${directoryListingsMarkdown(listings)}\n`],
      ["docs/llms.txt", `${directoryListingsLlmsLines(listings).join("\n")}\n`],
      ["docs/llms-full.txt", `${directoryListingsLlmsLines(listings).join("\n")}\n`]
    ]);

    assert.doesNotThrow(() => assertDirectoryListingParity(makeFiles(), skills, listings));

    const driftedHtml = makeFiles();
    driftedHtml.set("docs/index.html", driftedHtml.get("docs/index.html").replace("v0.5.9", "v0.5.3"));
    assert.throws(
      () => assertDirectoryListingParity(driftedHtml, skills, listings),
      /home page HTML directory listings do not match/
    );

    const driftedMd = makeFiles();
    driftedMd.set("docs/index.md", driftedMd.get("docs/index.md").replace("December 21, 2026", "December 17, 2026"));
    assert.throws(
      () => assertDirectoryListingParity(driftedMd, skills, listings),
      /index\.md directory listings do not match/
    );

    const driftedLlms = makeFiles();
    driftedLlms.set("docs/llms.txt", driftedLlms.get("docs/llms.txt").replace("v0.5.8", "v0.5.7"));
    assert.throws(
      () => assertDirectoryListingParity(driftedLlms, skills, listings),
      /docs\/llms\.txt is missing the Claude plugin directory listing/
    );
  });
});

describe("analytics and privacy wording", () => {
  test("generated pages load GA4 once and privacy copy matches the live notice", () => {
    const home = readFileSync(join(toolsDir, "..", "docs", "index.html"), "utf8");
    const privacy = readFileSync(join(toolsDir, "..", "docs", "privacy.html"), "utf8");
    const firms = readFileSync(join(toolsDir, "..", "docs", "for-firms.html"), "utf8");
    const morning = readFileSync(join(toolsDir, "..", "docs", "morning.html"), "utf8");
    const gaSrc = "https://www.googletagmanager.com/gtag/js?id=G-VVSKYK6M86";
    const clarityId = "1020k00k1ec";
    for (const [name, html] of [["index.html", home], ["privacy.html", privacy], ["for-firms.html", firms], ["morning.html", morning]]) {
      assert.equal(html.split(gaSrc).length - 1, 1, `${name} must load the Google tag once`);
      assert.match(html, /allow_google_signals: false, allow_ad_personalization_signals: false/);
      assert.equal(html.split(`"${clarityId}"`).length - 1, 1, `${name} must load the Clarity tag once`);
      assert.match(html, /https:\/\/www\.clarity\.ms\/tag\//);
      assert.match(html, /window\.clarity\("consentv2",\{ad_Storage:"denied",analytics_Storage:analytics\}\)/);
    }
    assert.match(home, /In the EEA, UK and Switzerland neither sets analytics cookies/);
    assert.match(home, /Microsoft Clarity/);
    assert.doesNotMatch(home, /sets no cookies|runs no analytics/);
    assert.match(privacy, /Updated December 31, 2026/);
    assert.match(privacy, /Google may still receive cookieless pings/);
    assert.match(privacy, /first-party cookies, including _ga and related cookies/);
    assert.match(privacy, /https:\/\/tools\.google\.com\/dlpage\/gaoptout/);
    assert.match(privacy, /This website also uses Microsoft Clarity/);
    assert.match(privacy, /anonymized session replays and heatmaps/);
    assert.match(privacy, /first-party cookies, including _clck and _clsk/);
    assert.match(privacy, /https:\/\/privacy\.microsoft\.com\/privacystatement/);
    assert.match(privacy, /block clarity\.ms/);
    assert.doesNotMatch(privacy, /no project analytics|zero tracking/);
    assert.match(firms, /What the website measures and what it never sees/);
    assert.match(firms, /Microsoft Clarity/);
    assert.doesNotMatch(firms, /sets no cookies|Zero tracking/);
    const regionAt = home.indexOf('analytics_storage: "denied"');
    const grantAt = home.indexOf('analytics_storage: "granted"');
    const configAt = home.indexOf('gtag("config", "G-VVSKYK6M86"');
    const clarityAt = home.indexOf(`"${clarityId}"`);
    assert.ok(regionAt !== -1 && grantAt !== -1 && configAt !== -1 && regionAt < grantAt && grantAt < configAt);
    assert.ok(configAt < clarityAt);
    assert.match(home, /"GB"/);
    assert.match(home, /"CH"/);
    assert.match(home, /rel="manifest" href="site.webmanifest"/);
    assert.match(morning, /data-copy-target="prompt"/);
    assert.match(morning, /data-copy-target="install_command"/);
    assert.match(morning, /data-copy-target="skill_and_example"/);
  });

  test("homepage MCP catalog sits after the hero, with copy tracking and no unverified host claims", () => {
    const home = readFileSync(join(toolsDir, "..", "docs", "index.html"), "utf8");
    const siteJs = readFileSync(join(toolsDir, "..", "docs", "site.js"), "utf8");
    const mcpAt = home.indexOf('id="mcp"');
    const skillsAt = home.indexOf('id="skills"');
    const whatYouGetAt = home.indexOf("What you get");
    const faqAt = home.indexOf('id="faq"');
    assert.ok(mcpAt !== -1, "homepage must keep id=\"mcp\"");
    assert.ok(skillsAt !== -1 && mcpAt < skillsAt, "MCP section must come before What you get");
    assert.ok(whatYouGetAt !== -1 && mcpAt < whatYouGetAt, "MCP section must come before the What you get heading");
    assert.ok(faqAt !== -1 && skillsAt < faqAt, "What you get must stay before the FAQ");
    assert.match(home, /<section class="section mcp" id="mcp">/);
    assert.match(home, /Or connect your AI to the skill catalog/);
    assert.match(home, /data-copy="home-mcp"/);
    assert.match(home, /data-copy-target="mcp_url"/);
    assert.match(home, /data-skill-name="law-firm-skills"/);
    assert.match(home, /id="home-mcp-status"/);
    assert.match(home, /https:\/\/mcp\.lawfirmskills\.com\/mcp/);
    assert.match(home, /No login and no API key/);
    assert.match(home, /Read-only public skill catalog/);
    assert.match(home, /search_skills/);
    assert.match(home, /get_skill/);
    assert.match(home, /get_fictional_example/);
    assert.match(home, /list_by_role/);
    assert.match(home, /does not receive client files or private data/);
    assert.match(home, /installation\.md#connect-the-read-only-mcp-catalog/);
    assert.match(home, /privacy\.html/);
    assert.match(home, /Listed on Glama/);
    const mcpSection = home.slice(mcpAt, skillsAt);
    assert.match(mcpSection, /Claude Code 2\.1\.357\. Tested Jan 1, 2027/);
    assert.match(mcpSection, /Codex CLI 0\.180\.0\. Tested Jan 1, 2027/);
    assert.match(mcpSection, /claude mcp add --transport http law-firm-skills https:\/\/mcp\.lawfirmskills\.com\/mcp/);
    assert.match(mcpSection, /codex mcp add law-firm-skills --url https:\/\/mcp\.lawfirmskills\.com\/mcp/);
    assert.match(mcpSection, /data-copy="home-mcp-claude"/);
    assert.match(mcpSection, /data-copy="home-mcp-codex"/);
    assert.match(mcpSection, /data-copy-target="mcp_claude_code"/);
    assert.match(mcpSection, /data-copy-target="mcp_codex"/);
    assert.match(mcpSection, /id="home-mcp-claude-status"/);
    assert.match(mcpSection, /id="home-mcp-codex-status"/);
    assert.match(mcpSection, /Cursor, ChatGPT and other apps that accept a remote MCP URL: add the address above with no authentication \(not yet tested\)/);
    assert.doesNotMatch(mcpSection, /Claude Code, ChatGPT, Cursor, and Codex: MCP connection is not yet tested/);
    assert.doesNotMatch(mcpSection, /Cursor.{0,40}Tested Jan 1, 2027|ChatGPT.{0,40}Tested Jan 1, 2027/);
    assert.doesNotMatch(mcpSection, /official|approved by Anthropic|approved by OpenAI|endorsed/i);
    assert.doesNotMatch(home, /<h2>Look up a skill without installing<\/h2>/);
    assert.match(siteJs, /copy_target/);
    assert.match(siteJs, /mcp_url/);
    assert.match(siteJs, /mcp_claude_code/);
    assert.match(siteJs, /mcp_codex/);
    assert.match(siteJs, /destination: destination/);
    assert.match(siteJs, /mcp_endpoint/);
    assert.match(siteJs, /mcp\.lawfirmskills\.com/);
    const css = readFileSync(join(toolsDir, "..", "docs", "styles.css"), "utf8");
    assert.match(css, /\.section\.mcp \{[^}]*scroll-margin-top:/);
    const installation = readFileSync(join(toolsDir, "..", "docs", "installation.md"), "utf8");
    const compatibility = readFileSync(join(toolsDir, "..", "docs", "compatibility.md"), "utf8");
    const indexMd = readFileSync(join(toolsDir, "..", "docs", "index.md"), "utf8");
    const llms = readFileSync(join(toolsDir, "..", "docs", "llms.txt"), "utf8");
    for (const text of [installation, compatibility, indexMd, llms]) {
      assert.match(text, /claude mcp add --transport http law-firm-skills https:\/\/mcp\.lawfirmskills\.com\/mcp/);
      assert.match(text, /codex mcp add law-firm-skills --url https:\/\/mcp\.lawfirmskills\.com\/mcp/);
    }
    assert.match(installation, /Claude Code 2\.1\.357, tested January 1, 2027/);
    assert.match(installation, /Codex CLI 0\.180\.0, tested January 1, 2027/);
    assert.match(installation, /Cursor and ChatGPT MCP connections were not tested/);
    assert.match(compatibility, /Claude Code 2\.1\.357/);
    assert.match(compatibility, /Codex CLI 0\.180\.0/);
    assert.match(compatibility, /Cursor MCP connection was not tested/);
    assert.match(compatibility, /ChatGPT MCP connection was not tested/);
  });

  test("sitemap lists only canonical HTML pages", () => {
    const xml = readFileSync(join(toolsDir, "..", "docs", "sitemap.xml"), "utf8");
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    assert.equal(locs.length, 32);
    assert.ok(locs.includes("https://lawfirmskills.com/"));
    assert.ok(locs.includes("https://lawfirmskills.com/privacy.html"));
    assert.ok(locs.includes("https://lawfirmskills.com/morning.html"));
    assert.equal(locs.every((loc) => loc === "https://lawfirmskills.com/" || loc.endsWith(".html")), true);
    assert.equal(locs.some((loc) => /\.(md|txt|json|xml)$/.test(loc)), false);
    assert.match(readFileSync(join(toolsDir, "..", "docs", "morning.md"), "utf8"), /Work through today's tasks/);
    assert.match(readFileSync(join(toolsDir, "..", "docs", "llms.txt"), "utf8"), /https:\/\/lawfirmskills.com\/morning\.md/);
  });
});
