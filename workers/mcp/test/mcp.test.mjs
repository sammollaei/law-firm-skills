import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { REVIEW_NOTICE } from "../src/constants.js";
import { handleRequest } from "../src/index.js";
import { isSkillMarkdown } from "../src/validate.js";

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

// Upstream failures seen live on 2026-12-27: raw.githubusercontent.com answered
// 503, and one HTML error page was returned as the text of the fix skill.
describe("upstream failures never become skill content", () => {
  const ERROR_PAGE =
    "\n<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<html><head><title>503 Backend.max_conn reached</title></head>" +
    "<body><h1>Error 503 Backend.max_conn reached</h1></body></html>\n";
  const fallbackEnv = { ...env, SKILL_MD_FALLBACK_BASE_URL: "https://fixtures.local/fallback" };

  function fakeCache(seed = {}) {
    const store = new Map(Object.entries(seed));
    const puts = [];
    const deletes = [];
    return {
      store,
      puts,
      deletes,
      async match(key) {
        return store.has(key.url) ? new Response(store.get(key.url), { status: 200 }) : undefined;
      },
      async put(key, response) {
        const body = await response.text();
        puts.push({ url: key.url, body });
        store.set(key.url, body);
      },
      async delete(key) {
        deletes.push(key.url);
        return store.delete(key.url);
      }
    };
  }

  async function withCache(cache, run) {
    const previous = globalThis.caches;
    globalThis.caches = { default: cache };
    try {
      return await run();
    } finally {
      if (previous === undefined) delete globalThis.caches;
      else globalThis.caches = previous;
    }
  }

  // overrides: url -> Response factory. Fallback URLs map onto the same fixtures.
  function fetchWith(overrides) {
    return async (url) => {
      const key = String(url);
      if (overrides[key]) return overrides[key]();
      return fixtureFetch(key.replace("https://fixtures.local/fallback/", "https://fixtures.local/skills/"));
    };
  }

  async function callTool(name, args, fetchImpl, useEnv = env) {
    const response = await handleRequest(
      new Request("https://mcp.example/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } })
      }),
      useEnv,
      {},
      fetchImpl
    );
    return (await response.json()).result;
  }

  const fixUrl = "https://fixtures.local/skills/fix/SKILL.md";
  const fixDisk = readFileSync(join(repoRoot, "skills", "fix", "SKILL.md"), "utf8");

  test("isSkillMarkdown accepts only frontmatter that names the slug", () => {
    assert.equal(isSkillMarkdown(fixDisk, "fix"), true);
    assert.equal(isSkillMarkdown(fixDisk, "verify"), false);
    assert.equal(isSkillMarkdown(ERROR_PAGE, "fix"), false);
    assert.equal(isSkillMarkdown("", "fix"), false);
    assert.equal(isSkillMarkdown("---\nname: fix\n", "fix"), false);
    assert.equal(isSkillMarkdown(undefined, "fix"), false);
    for (const slug of SKILL_NAMES) {
      const disk = readFileSync(join(repoRoot, "skills", slug, "SKILL.md"), "utf8");
      assert.equal(isSkillMarkdown(disk, slug), true, slug);
    }
  });

  for (const [label, status] of [
    ["a 503 error page", 503],
    ["an error page served with status 200", 200]
  ]) {
    test(`get_skill returns a tool error for ${label} and caches nothing bad`, async () => {
      const cache = fakeCache();
      const result = await withCache(cache, () =>
        callTool("get_skill", { slug: "fix" }, fetchWith({ [fixUrl]: () => new Response(ERROR_PAGE, { status }) }))
      );
      assert.equal(result.isError, true);
      assert.equal(result.structuredContent.error, "upstream_unavailable");
      assert.equal(result.structuredContent.skill_md, undefined);
      assert.doesNotMatch(JSON.stringify(result), /Backend\.max_conn|<html/);
      assert.equal(cache.store.has(fixUrl), false);
      for (const put of cache.puts) assert.doesNotMatch(put.body, /<html/);
    });

    test(`get_fictional_example returns a tool error for ${label}`, async () => {
      const result = await callTool(
        "get_fictional_example",
        { slug: "fix" },
        fetchWith({ [fixUrl]: () => new Response(ERROR_PAGE, { status }) })
      );
      assert.equal(result.isError, true);
      assert.doesNotMatch(JSON.stringify(result), /Backend\.max_conn|<html/);
    });
  }

  test("a failed primary source falls back to the second source", async () => {
    const cache = fakeCache();
    const result = await withCache(cache, () =>
      callTool(
        "get_skill",
        { slug: "fix" },
        fetchWith({ [fixUrl]: () => new Response(ERROR_PAGE, { status: 503 }) }),
        fallbackEnv
      )
    );
    assert.equal(result.isError, false);
    assert.equal(result.structuredContent.skill_md, fixDisk);
    assert.equal(cache.store.has(fixUrl), false);
    assert.equal(cache.store.get("https://fixtures.local/fallback/fix/SKILL.md"), fixDisk);
  });

  test("an error page already in the cache is dropped and refetched", async () => {
    const cache = fakeCache({ [fixUrl]: ERROR_PAGE });
    const result = await withCache(cache, () => callTool("get_skill", { slug: "fix" }, fixtureFetch));
    assert.equal(result.isError, false);
    assert.equal(result.structuredContent.skill_md, fixDisk);
    assert.deepEqual(cache.deletes, [fixUrl]);
    assert.equal(cache.store.get(fixUrl), fixDisk);
  });

  test("a valid cached skill is served without a new fetch", async () => {
    const cache = fakeCache({ [fixUrl]: fixDisk });
    let fetchedFix = 0;
    const result = await withCache(cache, () =>
      callTool("get_skill", { slug: "fix" }, async (url) => {
        if (String(url) === fixUrl) fetchedFix += 1;
        return fixtureFetch(url);
      })
    );
    assert.equal(result.structuredContent.skill_md, fixDisk);
    assert.equal(fetchedFix, 0);
  });

  test("an unavailable or malformed catalog is a tool error, not a crash", async () => {
    const catalogUrl = "https://fixtures.local/catalog.json";
    for (const bad of [
      () => new Response(ERROR_PAGE, { status: 503 }),
      () => new Response(ERROR_PAGE, { status: 200 }),
      () => new Response(JSON.stringify({ nope: [] }), { status: 200 })
    ]) {
      const cache = fakeCache();
      const result = await withCache(cache, () =>
        callTool("search_skills", {}, fetchWith({ [catalogUrl]: bad }))
      );
      assert.equal(result.isError, true);
      assert.equal(cache.store.has(catalogUrl), false);
    }
  });

  test("a source that never answers is given up on in bounded time", async () => {
    const never = () => new Promise(() => {});
    const fastEnv = { ...env, FETCH_TIMEOUT_MS: "80" };
    const started = Date.now();
    const result = await callTool("get_skill", { slug: "fix" }, fetchWith({ [fixUrl]: never }), fastEnv);
    assert.equal(result.isError, true);
    assert.ok(Date.now() - started < 2000, "gave up within the limit");

    // A stalled primary still falls back to the second source.
    const viaFallback = await callTool(
      "get_skill",
      { slug: "fix" },
      fetchWith({ [fixUrl]: never }),
      { ...fallbackEnv, FETCH_TIMEOUT_MS: "80" }
    );
    assert.equal(viaFallback.isError, false);
    assert.equal(viaFallback.structuredContent.skill_md, fixDisk);

    // Headers arrive but the body never does.
    const stalledBody = () => ({ ok: true, status: 200, headers: new Headers(), text: never });
    const startedBody = Date.now();
    const bodyResult = await callTool("get_skill", { slug: "fix" }, fetchWith({ [fixUrl]: stalledBody }), fastEnv);
    assert.equal(bodyResult.isError, true);
    assert.ok(Date.now() - startedBody < 2000);

    // A stalled catalog is bounded too.
    const startedCatalog = Date.now();
    const catalogResult = await callTool(
      "search_skills",
      {},
      fetchWith({ "https://fixtures.local/skills.json": never }),
      fastEnv
    );
    assert.equal(catalogResult.isError, true);
    assert.ok(Date.now() - startedCatalog < 2000);
  });

  test("a slow answer that arrives after the deadline is not cached", async () => {
    const cache = fakeCache();
    const late = () => new Promise((resolve) => setTimeout(() => resolve(new Response(fixDisk, { status: 200 })), 300));
    const result = await withCache(cache, () =>
      callTool("get_skill", { slug: "fix" }, fetchWith({ [fixUrl]: late }), { ...env, FETCH_TIMEOUT_MS: "60" })
    );
    assert.equal(result.isError, true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(cache.store.has(fixUrl), false);
  });

  test("a 200 with missing or wrong content is not treated as a skill", async () => {
    const otherSkill = readFileSync(join(repoRoot, "skills", "verify", "SKILL.md"), "utf8");
    const bodies = {
      "an empty body": "",
      "frontmatter with no name": "---\ndescription: something\n---\nBody\n",
      "another skill's file": otherSkill,
      "markdown with no frontmatter": "# fix\n\nname: fix\n",
      "JSON null": "null"
    };
    for (const [label, body] of Object.entries(bodies)) {
      const cache = fakeCache();
      const result = await withCache(cache, () =>
        callTool("get_skill", { slug: "fix" }, fetchWith({ [fixUrl]: () => new Response(body, { status: 200 }) }))
      );
      assert.equal(result.isError, true, label);
      assert.equal(cache.store.has(fixUrl), false, label);
    }
  });

  test("skills.json with fields absent is a tool error, never an empty catalog", async () => {
    const skillsUrl = "https://fixtures.local/skills.json";
    for (const body of ["{}", "null", "[]", JSON.stringify({ skills: null }), JSON.stringify({ skills: "24" }), ""]) {
      const result = await callTool("list_by_role", {}, fetchWith({ [skillsUrl]: () => new Response(body, { status: 200 }) }));
      assert.equal(result.isError, true, body);
    }
  });

  test("two calls at once for the same skill both get the real text", async () => {
    const cache = fakeCache();
    const results = await withCache(cache, () =>
      Promise.all([
        callTool("get_skill", { slug: "fix" }, fixtureFetch),
        callTool("get_skill", { slug: "fix" }, fixtureFetch),
        callTool("get_fictional_example", { slug: "fix" }, fixtureFetch)
      ])
    );
    for (const result of results) assert.equal(result.isError, false);
    assert.equal(results[0].structuredContent.skill_md, fixDisk);
    assert.equal(results[1].structuredContent.skill_md, fixDisk);
    assert.equal(cache.store.get(fixUrl), fixDisk);
  });

  test("malformed or cut-off frontmatter is not a skill", async () => {
    const bad = {
      "closing marker glued to text": "---\nname: fix\n---not-a-delimiter\n<html>error</html>",
      "no closing marker": "---\nname: fix\ndescription: x\n",
      "header only, nothing after it": "---\nname: fix\n---\n",
      "header only, blank lines after it": "---\nname: fix\n---\n\n  \n",
      "mismatched quotes": "---\nname: \"fix'\n---\nBody\n",
      "two names": "---\nname: fix\nname: verify\n---\nBody\n",
      "indented name only": "---\nmetadata:\n  name: fix\n---\nBody\n",
      "opening marker with trailing text": "--- x\nname: fix\n---\nBody\n"
    };
    for (const [label, body] of Object.entries(bad)) {
      assert.equal(isSkillMarkdown(body, "fix"), false, label);
      const cache = fakeCache();
      const result = await withCache(cache, () =>
        callTool("get_skill", { slug: "fix" }, fetchWith({ [fixUrl]: () => new Response(body, { status: 200 }) }))
      );
      assert.equal(result.isError, true, label);
      assert.equal(cache.store.has(fixUrl), false, label);
    }
    assert.equal(isSkillMarkdown("---\nname: 'fix'\n---\nBody\n", "fix"), true);
    assert.equal(isSkillMarkdown("---\r\nname: fix\r\n---\r\nBody\r\n", "fix"), true);
    assert.equal(isSkillMarkdown(fixDisk, ""), false);
  });

  test("a broken cache never fails or stalls a call", async () => {
    const never = () => new Promise(() => {});
    const boom = () => Promise.reject(new Error("cache read failed detail"));
    const variants = {
      "match rejects": { match: boom },
      "match throws": {
        match: () => {
          throw new Error("cache read failed detail");
        }
      },
      "match never answers": { match: never },
      "cached body never arrives": { match: async () => ({ text: never }) },
      "cached body read rejects": { match: async () => ({ text: boom }) },
      "put rejects": { put: boom },
      "put never answers": { put: never },
      "put throws": {
        put: () => {
          throw new Error("cache write failed detail");
        }
      }
    };
    for (const [label, override] of Object.entries(variants)) {
      const cache = { ...fakeCache(), ...override };
      const started = Date.now();
      const result = await withCache(cache, () => callTool("get_skill", { slug: "fix" }, fixtureFetch));
      assert.equal(result.isError, false, label);
      assert.equal(result.structuredContent.skill_md, fixDisk, label);
      assert.ok(Date.now() - started < 4000, label);
      assert.doesNotMatch(JSON.stringify(result), /cache (read|write) failed detail/, label);
    }

    // A poisoned entry whose delete fails is still not served.
    const poisoned = { ...fakeCache({ [fixUrl]: ERROR_PAGE }), delete: boom };
    const result = await withCache(poisoned, () => callTool("get_skill", { slug: "fix" }, fixtureFetch));
    assert.equal(result.structuredContent.skill_md, fixDisk);

    // With waitUntil, a cache write that never finishes does not hold the answer.
    const pending = [];
    const stalledPut = { ...fakeCache(), put: never };
    const startedWait = Date.now();
    const response = await withCache(stalledPut, () =>
      handleRequest(
        new Request("https://mcp.example/mcp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "get_skill", arguments: { slug: "fix" } } })
        }),
        env,
        { waitUntil: (p) => pending.push(p) },
        fixtureFetch
      )
    );
    assert.equal((await response.json()).result.isError, false);
    assert.ok(Date.now() - startedWait < 400);
    assert.ok(pending.length > 0);
  });

  test("a catalog whose entries are unusable is rejected and the fallback is used", async () => {
    const catalogUrl = "https://fixtures.local/catalog.json";
    const skillsUrl = "https://fixtures.local/skills.json";
    const badDocs = ['{"skills":[null]}', '{"skills":[]}', '{"skills":[{"title":"no name"}]}', '{"skills":[{"name":""}]}', '{"skills":[["fix"]]}'];
    for (const body of badDocs) {
      for (const url of [catalogUrl, skillsUrl]) {
        const cache = fakeCache();
        const result = await withCache(cache, () =>
          callTool("search_skills", {}, fetchWith({ [url]: () => new Response(body, { status: 200 }) }))
        );
        assert.equal(result.isError, true, `${url} ${body}`);
        assert.equal(cache.store.has(url), false, `${url} ${body}`);
      }
    }
    const withFallback = { ...env, CATALOG_JSON_FALLBACK_URL: "https://fixtures.local/catalog-fallback.json" };
    const good = readFileSync(join(repoRoot, "docs/_data/catalog.json"), "utf8");
    const result = await callTool(
      "get_fictional_example",
      { slug: "fix" },
      fetchWith({
        [catalogUrl]: () => new Response('{"skills":[null]}', { status: 200 }),
        "https://fixtures.local/catalog-fallback.json": () => new Response(good, { status: 200 })
      }),
      withFallback
    );
    assert.equal(result.isError, false);
  });

  test("a catalog entry with a field of the wrong type rejects the file", async () => {
    const catalogUrl = "https://fixtures.local/catalog.json";
    const skillsUrl = "https://fixtures.local/skills.json";
    const wrong = [
      { name: "fix", roles: {} },
      { name: "fix", roles: "solo" },
      { name: "fix", roles: [1] },
      { name: "fix", title: 5 },
      { name: "fix", description: {} },
      { name: "fix", category: [] },
      { name: "fix", when: 1 },
      { name: "fix", example: [] },
      { name: "fix", lookFor: "x" },
      { name: "fix", willNot: [null] },
      { name: "fix", estimated_minutes: "15" },
      { name: "fix", page: {} },
      { name: "fix", source: 7 },
      { name: "fix", sensitive_data_warning: "true" },
      { name: "fix", has_fictional_example: 1 },
      { name: "fix", featured: "no" }
    ];
    for (const entry of wrong) {
      const body = JSON.stringify({ skills: [entry] });
      for (const url of [catalogUrl, skillsUrl]) {
        const cache = fakeCache();
        for (const tool of [["search_skills", {}], ["list_by_role", {}], ["get_skill", { slug: "fix" }], ["get_fictional_example", { slug: "fix" }]]) {
          const result = await withCache(cache, () =>
            callTool(tool[0], tool[1], fetchWith({ [url]: () => new Response(body, { status: 200 }) }))
          );
          assert.equal(result.isError, true, `${url} ${body} ${tool[0]}`);
        }
        assert.equal(cache.store.has(url), false, `${url} ${body}`);
      }
    }
    for (const body of [
      '{"skills":[{"name":"fix"}],"version":5}',
      '{"skills":[{"name":"fix"}],"license":7}',
      '{"skills":[{"name":"fix"}],"license":["MIT"]}',
      '{"skills":[{"name":"fix"}],"publisher":{"name":"x"}}',
      '{"skills":[{"name":"fix"}],"publisher":false}',
      '[{"name":"fix"}]'
    ]) {
      const result = await callTool("search_skills", {}, fetchWith({ [skillsUrl]: () => new Response(body, { status: 200 }) }));
      assert.equal(result.isError, true, body);
    }
    // null means absent, and is accepted.
    const sparse = JSON.stringify({ skills: [{ name: "fix", roles: null, title: null, estimated_minutes: null }] });
    const ok = await callTool(
      "search_skills",
      {},
      fetchWith({ [skillsUrl]: () => new Response(sparse, { status: 200 }), [catalogUrl]: () => new Response(sparse, { status: 200 }) })
    );
    assert.equal(ok.isError, false);
    assert.equal(ok.structuredContent.count, 1);
  });

  test("skills.json falls back to its second source", async () => {
    const skillsUrl = "https://fixtures.local/skills.json";
    const good = readFileSync(join(repoRoot, "docs/skills.json"), "utf8");
    const result = await callTool(
      "search_skills",
      {},
      fetchWith({
        [skillsUrl]: () => new Response('{"skills":[]}', { status: 200 }),
        "https://fixtures.local/skills-fallback.json": () => new Response(good, { status: 200 })
      }),
      { ...env, SKILLS_JSON_FALLBACK_URL: "https://fixtures.local/skills-fallback.json" }
    );
    assert.equal(result.isError, false);
    assert.equal(result.structuredContent.count, 24);
  });

  test("an unexpected failure inside a tool is the retry message, with no detail", async () => {
    const response = await handleRequest(
      new Request("https://mcp.example/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "get_skill", arguments: { slug: "fix" } } })
      }),
      { ...env, SKILL_MD_BASE_URL: "not a url ::" },
      {},
      fixtureFetch
    );
    const payload = await response.json();
    assert.equal(payload.error, undefined);
    assert.equal(payload.result.isError, true);
    assert.doesNotMatch(JSON.stringify(payload), /not a url|Invalid URL/);
  });

  test("a bad call gets its own error even while every source is down", async () => {
    const down = async () => new Response(ERROR_PAGE, { status: 503 });
    async function rpcDown(params) {
      const response = await handleRequest(
        new Request("https://mcp.example/mcp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/call", params })
        }),
        env,
        {},
        down
      );
      return response.json();
    }
    const unknownTool = await rpcDown({ name: "delete_skill", arguments: { slug: "morning" } });
    assert.equal(unknownTool.error.code, -32601);
    for (const name of ["get_skill", "get_fictional_example"]) {
      const missing = await rpcDown({ name, arguments: {} });
      assert.equal(missing.error.code, -32602, name);
      assert.equal(missing.error.data.missing, "slug", name);
    }
    // Whether a slug exists is only known from the published list.
    const unknownSlug = await rpcDown({ name: "get_skill", arguments: { slug: "not-a-skill" } });
    assert.equal(unknownSlug.result.isError, true);
    assert.equal(unknownSlug.result.structuredContent.error, "upstream_unavailable");
  });

  test("a network failure is a tool error", async () => {
    const result = await callTool(
      "get_skill",
      { slug: "fix" },
      fetchWith({
        [fixUrl]: () => {
          throw new Error("connection reset");
        }
      })
    );
    assert.equal(result.isError, true);
    assert.doesNotMatch(JSON.stringify(result), /connection reset/);
  });
});
