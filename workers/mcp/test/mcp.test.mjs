import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { handleRequest, REVIEW_NOTICE } from "../src/index.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const skillsJson = JSON.parse(readFileSync(join(repoRoot, "docs/skills.json"), "utf8"));
const catalogJson = JSON.parse(readFileSync(join(repoRoot, "docs/_data/catalog.json"), "utf8"));
const SKILL_NAMES = skillsJson.skills.map((skill) => skill.name);

const env = {
  SKILLS_JSON_URL: "https://fixtures.local/skills.json",
  CATALOG_JSON_URL: "https://fixtures.local/catalog.json",
  SKILL_MD_BASE_URL: "https://fixtures.local/skills",
  SITE_ORIGIN: "https://lawfirmskills.com",
  GITHUB_REPO: "https://github.com/sammollaei/law-firm-skills",
  CACHE_TTL_SECONDS: "600"
};

function localFileFor(url) {
  const parsed = new URL(url);
  if (parsed.origin !== "https://fixtures.local") {
    throw new Error(`unexpected upstream URL: ${url}`);
  }
  if (parsed.pathname === "/skills.json") return join(repoRoot, "docs/skills.json");
  if (parsed.pathname === "/catalog.json") return join(repoRoot, "docs/_data/catalog.json");
  const match = parsed.pathname.match(/^\/skills\/([a-z0-9-]+)\/SKILL\.md$/);
  if (match) return join(repoRoot, "skills", match[1], "SKILL.md");
  return null;
}

async function fixtureFetch(url) {
  const path = localFileFor(String(url));
  if (!path) return new Response("not found", { status: 404 });
  try {
    const body = readFileSync(path);
    const type = path.endsWith(".json") ? "application/json" : "text/markdown; charset=utf-8";
    return new Response(body, { status: 200, headers: { "Content-Type": type } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}

async function request(path, init = {}) {
  return handleRequest(new Request(`https://mcp.example${path}`, init), env, {}, fixtureFetch);
}

async function rpc(method, params, id = 1) {
  const response = await request("/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params })
  });
  const payload = await response.json();
  return { response, payload };
}

function parseTool(payload) {
  assert.equal(payload.jsonrpc, "2.0");
  assert.ok(payload.result, JSON.stringify(payload));
  assert.equal(payload.result.isError, false);
  return payload.result.structuredContent || JSON.parse(payload.result.content[0].text);
}

describe("Law Firm Skills MCP worker", () => {
  test("GET /health and GET / return read-only metadata", async () => {
    const health = await request("/health");
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("Access-Control-Allow-Origin"), "*");
    const healthBody = await health.json();
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.status, "ok");
    assert.equal(healthBody.auth, "none");
    assert.equal(healthBody.read_only, true);

    const root = await request("/");
    assert.equal(root.status, 200);
    const rootBody = await root.json();
    assert.equal(rootBody.publisher, "Sam Mollaei");
    assert.equal(rootBody.license, "MIT");
    assert.equal(rootBody.endpoint, "/mcp");
    assert.equal(rootBody.read_only, true);
    assert.deepEqual(rootBody.tools, [
      "search_skills",
      "get_skill",
      "get_fictional_example",
      "list_by_role"
    ]);
    assert.equal(rootBody.notice, REVIEW_NOTICE);
  });

  test("CORS OPTIONS returns allow headers", async () => {
    const response = await request("/mcp", { method: "OPTIONS" });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    assert.match(response.headers.get("Access-Control-Allow-Methods"), /POST/);
    assert.match(response.headers.get("Access-Control-Allow-Headers"), /Content-Type/);
  });

  test("initialize, ping, and notifications/initialized", async () => {
    const initialized = await rpc("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "test", version: "1.0.0" }
    });
    assert.equal(initialized.response.status, 200);
    assert.equal(initialized.payload.result.serverInfo.name, "law-firm-skills-mcp");
    assert.equal(initialized.payload.result.protocolVersion, "2025-03-26");
    assert.ok(initialized.payload.result.capabilities.tools);

    const ping = await rpc("ping", {});
    assert.deepEqual(ping.payload.result, {});

    const notice = await request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })
    });
    assert.equal(notice.status, 202);
  });

  test("tools/list exposes the four read-only tools", async () => {
    const { payload } = await rpc("tools/list", {});
    const names = payload.result.tools.map((tool) => tool.name);
    assert.deepEqual(names, [
      "search_skills",
      "get_skill",
      "get_fictional_example",
      "list_by_role"
    ]);
    assert.equal(payload.result.tools.length, 4);
    for (const tool of payload.result.tools) {
      assert.equal(typeof tool.title, "string");
      assert.ok(tool.title.trim().length > 0, `${tool.name} title must be a non-empty string`);
      assert.equal(tool.annotations?.readOnlyHint, true);
    }
    assert.deepEqual(
      payload.result.tools.map((tool) => tool.title),
      [
        "Search Law Firm Skills",
        "Get Law Firm Skill",
        "Get Fictional Skill Example",
        "List Skills by Role"
      ]
    );
    for (const tool of payload.result.tools) {
      assert.deepEqual(tool.annotations, {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
      });
    }
  });

  test("search_skills filters by query, role, and category", async () => {
    const all = parseTool((await rpc("tools/call", { name: "search_skills", arguments: {} })).payload);
    assert.equal(all.count, 24);
    assert.equal(all.skills.length, 24);

    const morning = parseTool(
      (await rpc("tools/call", { name: "search_skills", arguments: { query: "morning" } })).payload
    );
    assert.ok(morning.skills.some((skill) => skill.slug === "morning"));
    assert.ok(morning.skills.every((skill) => skill.web_url.startsWith("https://lawfirmskills.com/")));
    assert.ok(
      morning.skills.every((skill) =>
        skill.github_url.startsWith("https://github.com/sammollaei/law-firm-skills/blob/main/skills/")
      )
    );

    const solo = parseTool(
      (await rpc("tools/call", { name: "search_skills", arguments: { role: "solo" } })).payload
    );
    assert.ok(solo.count > 0);
    assert.ok(solo.skills.every((skill) => skill.roles.includes("solo")));

    const grow = parseTool(
      (await rpc("tools/call", { name: "search_skills", arguments: { workflow: "grow" } })).payload
    );
    assert.ok(grow.skills.every((skill) => skill.category === "grow"));
    assert.ok(grow.skills.some((skill) => skill.slug === "decide"));
  });

  test("get_skill returns SKILL.md for all 24 skills and meeting aliases", async () => {
    assert.equal(SKILL_NAMES.length, 24);
    for (const slug of SKILL_NAMES) {
      const result = parseTool(
        (await rpc("tools/call", { name: "get_skill", arguments: { slug } })).payload
      );
      const disk = readFileSync(join(repoRoot, "skills", slug, "SKILL.md"), "utf8");
      assert.equal(result.slug, slug);
      assert.equal(result.skill_md, disk);
      assert.equal(result.notice, REVIEW_NOTICE);
      assert.equal(
        result.github_url,
        `https://github.com/sammollaei/law-firm-skills/blob/main/skills/${slug}/SKILL.md`
      );
      if (slug === "meeting") {
        assert.equal(result.web_url, "https://lawfirmskills.com/meeting-review.html");
      } else if (slug === "meeting-prep") {
        assert.equal(result.web_url, "https://lawfirmskills.com/meeting.html");
      } else {
        assert.equal(result.web_url, `https://lawfirmskills.com/${slug}.html`);
      }
    }

    const alias = parseTool(
      (await rpc("tools/call", { name: "get_skill", arguments: { slug: "meeting-review" } })).payload
    );
    assert.equal(alias.slug, "meeting");
    assert.equal(alias.web_url, "https://lawfirmskills.com/meeting-review.html");
    assert.match(alias.skill_md, /^---\nname: meeting\n/);
  });

  test("get_fictional_example covers all 24 skills", async () => {
    const catalogByName = new Map(catalogJson.skills.map((entry) => [entry.name, entry]));
    for (const slug of SKILL_NAMES) {
      const result = parseTool(
        (await rpc("tools/call", { name: "get_fictional_example", arguments: { slug } })).payload
      );
      const entry = catalogByName.get(slug);
      assert.equal(result.slug, slug);
      assert.equal(result.fictional_example, entry.example);
      assert.deepEqual(result.what_good_output_looks_like, entry.lookFor);
      assert.match(result.combined_prompt, /## Fictional example/);
      assert.match(result.combined_prompt, /## What good output looks like/);
      assert.ok(result.combined_prompt.includes(entry.example));
      assert.ok(result.combined_prompt.includes(REVIEW_NOTICE));
      assert.ok(result.combined_prompt.includes(`name: ${slug}`));
    }

    const alias = parseTool(
      (await rpc("tools/call", { name: "get_fictional_example", arguments: { slug: "meeting-review" } }))
        .payload
    );
    assert.equal(alias.slug, "meeting");
  });

  test("list_by_role groups and filters", async () => {
    const all = parseTool(
      (await rpc("tools/call", { name: "list_by_role", arguments: { role: "all" } })).payload
    );
    assert.equal(all.role, "all");
    assert.ok(all.groups.solo.length > 0);
    assert.ok(all.groups["managing-partner"].length > 0);
    assert.ok(all.groups["legal-ops"].length > 0);

    const legalOps = parseTool(
      (await rpc("tools/call", { name: "list_by_role", arguments: { role: "legal-ops" } })).payload
    );
    assert.equal(legalOps.role, "legal-ops");
    assert.ok(legalOps.skills.every((skill) => skill.roles.includes("legal-ops")));
    assert.ok(legalOps.skills.some((skill) => skill.slug === "email"));

    const partner = parseTool(
      (await rpc("tools/call", { name: "list_by_role", arguments: { role: "managing-partner" } }))
        .payload
    );
    assert.equal(partner.role, "managing-partner");
    assert.ok(partner.skills.some((skill) => skill.slug === "profit-plan"));
  });

  test("invalid JSON, unknown method, unknown slug, and missing args", async () => {
    const invalid = await request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json"
    });
    assert.equal(invalid.status, 400);
    const invalidBody = await invalid.json();
    assert.equal(invalidBody.error.code, -32700);

    const unknown = await rpc("tools/unknown", {});
    assert.equal(unknown.payload.error.code, -32601);

    const missing = await rpc("tools/call", { name: "get_skill", arguments: {} });
    assert.equal(missing.payload.error.code, -32602);
    assert.equal(missing.payload.error.data.missing, "slug");

    const unknownSlug = await rpc("tools/call", {
      name: "get_skill",
      arguments: { slug: "not-a-skill" }
    });
    assert.equal(unknownSlug.payload.error.code, -32602);
    assert.equal(unknownSlug.payload.error.message, "Unknown skill slug");

    const unknownTool = await rpc("tools/call", { name: "delete_skill", arguments: { slug: "morning" } });
    assert.equal(unknownTool.payload.error.code, -32601);
  });
});
