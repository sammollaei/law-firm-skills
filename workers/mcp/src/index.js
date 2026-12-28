/**
 * Law Firm Skills remote MCP server.
 * Published by Sam Mollaei. MIT License.
 * Zero-auth, read-only, stateless Streamable HTTP JSON-RPC 2.0.
 */

import { isSkillMarkdown, parseSkillsArrayJson } from "./validate.js";

import { PUBLISHER_LINE, REVIEW_NOTICE } from "./constants.js";

const SERVER_NAME = "law-firm-skills-mcp";
const SERVER_VERSION = "0.5.9";
const DEFAULT_PROTOCOL = "2025-03-26";
const KNOWN_PROTOCOLS = new Set([
  "2024-11-05",
  "2025-03-26",
  "2025-06-18",
  "2025-11-25"
]);

const PAGE_EXCEPTIONS = {
  "meeting-prep": "meeting.html",
  meeting: "meeting-review.html"
};

const SLUG_ALIASES = {
  "meeting-review": "meeting",
  "meeting-review.html": "meeting",
  "meeting.html": "meeting-prep"
};

const ROLE_ALIASES = {
  solo: "solo",
  "managing-partner": "partner",
  partner: "partner",
  "legal-ops": "staff",
  staff: "staff",
  all: "all"
};

const PUBLIC_ROLES = {
  solo: "solo",
  partner: "managing-partner",
  staff: "legal-ops"
};

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

const MAX_LIST_ROWS = 24;
const SUMMARY_MAX_CHARS = 160;
const SKILL_BODY_MODES = new Set(["both", "text", "structured"]);

const STRING = { type: "string" };
const STRING_LIST = { type: "array", items: STRING };
const NULLABLE_STRING = { type: ["string", "null"] };
const NULLABLE_NUMBER = { type: ["number", "null"] };

// One row of a list answer. Lists stay short: the long description and the
// two URLs are in get_skill.
const LIST_ROW_PROPERTIES = {
  slug: STRING,
  title: STRING,
  summary: { type: "string", maxLength: SUMMARY_MAX_CHARS },
  roles: STRING_LIST,
  estimated_minutes: NULLABLE_NUMBER,
  category: NULLABLE_STRING
};
const LIST_ROW_SCHEMA = {
  type: "object",
  properties: LIST_ROW_PROPERTIES,
  required: Object.keys(LIST_ROW_PROPERTIES),
  additionalProperties: false
};

// The full header get_skill and get_fictional_example share.
const SKILL_HEADER_PROPERTIES = {
  slug: STRING,
  title: STRING,
  summary: STRING,
  roles: STRING_LIST,
  estimated_minutes: NULLABLE_NUMBER,
  category: NULLABLE_STRING,
  web_url: STRING,
  github_url: STRING
};

// What a tool returns with isError true when a published file cannot be
// loaded. It is part of every output schema because clients built on the
// official SDKs check an error result's structuredContent against the schema.
const UNAVAILABLE_SCHEMA = {
  type: "object",
  properties: {
    error: { type: "string", enum: ["upstream_unavailable"] },
    message: STRING,
    retryable: { type: "boolean" }
  },
  required: ["error", "message", "retryable"],
  additionalProperties: false
};

function outputSchema(properties, optional = []) {
  return {
    type: "object",
    anyOf: [
      {
        type: "object",
        properties,
        required: Object.keys(properties).filter((key) => !optional.includes(key)),
        additionalProperties: false
      },
      UNAVAILABLE_SCHEMA
    ]
  };
}

const SEARCH_OUTPUT_PROPERTIES = {
  count: { type: "integer" },
  total: { type: "integer" },
  skills: { type: "array", items: LIST_ROW_SCHEMA },
  notice: STRING
};

const LIST_BY_ROLE_OUTPUT_PROPERTIES = {
  role: { type: "string", enum: ["all", "solo", "managing-partner", "legal-ops"] },
  count: { type: "integer" },
  skills: { type: "array", items: LIST_ROW_SCHEMA },
  notice: STRING
};

const GET_SKILL_OUTPUT_PROPERTIES = {
  ...SKILL_HEADER_PROPERTIES,
  skill_md: STRING,
  metadata: {
    type: "object",
    properties: {
      name: STRING,
      title: STRING,
      category: NULLABLE_STRING,
      version: NULLABLE_STRING,
      roles: STRING_LIST,
      estimated_minutes: NULLABLE_NUMBER,
      sensitive_data_warning: { type: "boolean" },
      license: STRING,
      publisher: STRING
    },
    required: [
      "name",
      "title",
      "category",
      "version",
      "roles",
      "estimated_minutes",
      "sensitive_data_warning",
      "license",
      "publisher"
    ],
    additionalProperties: false
  },
  notice: STRING,
  publisher: STRING
};

const FICTIONAL_EXAMPLE_OUTPUT_PROPERTIES = {
  ...SKILL_HEADER_PROPERTIES,
  fictional_example: STRING,
  what_good_output_looks_like: STRING_LIST,
  will_not: STRING_LIST,
  combined_prompt: STRING,
  notice: STRING,
  sensitive_data_warning: STRING
};

const TOOLS = [
  {
    name: "search_skills",
    title: "Search Law Firm Skills",
    description:
      "Search the 24 Law Firm Skills by optional keyword, role, or category. Returns slug, title, a short summary, roles, estimated minutes, and category. Call get_skill for the full text and links.",
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Optional keyword matched against slug, title, summary, and category."
        },
        role: {
          type: "string",
          description: "Optional role filter: solo, managing-partner, or legal-ops."
        },
        category: {
          type: "string",
          description: "Optional category or workflow group: start, run, manage, grow, or informed."
        },
        workflow: {
          type: "string",
          description: "Alias for category."
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: MAX_LIST_ROWS,
          description: "Optional maximum number of skills to return. Defaults to 24."
        }
      },
      additionalProperties: false
    },
    outputSchema: outputSchema(SEARCH_OUTPUT_PROPERTIES)
  },
  {
    name: "get_skill",
    title: "Get Law Firm Skill",
    description:
      "Fetch one Law Firm Skill by slug, including full SKILL.md text, metadata, web URL, GitHub source URL, and the attorney-review notice.",
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Skill slug. meeting and meeting-review both resolve to the meeting skill."
        }
      },
      required: ["slug"],
      additionalProperties: false
    },
    outputSchema: outputSchema(GET_SKILL_OUTPUT_PROPERTIES)
  },
  {
    name: "get_fictional_example",
    title: "Get Fictional Skill Example",
    description:
      "Fetch one skill's fictional sample input, what good output looks like, and a ready-to-paste combined prompt so the skill can be tried with zero real client data.",
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Skill slug. meeting and meeting-review both resolve to the meeting skill."
        }
      },
      required: ["slug"],
      additionalProperties: false
    },
    outputSchema: outputSchema(FICTIONAL_EXAMPLE_OUTPUT_PROPERTIES)
  },
  {
    name: "list_by_role",
    title: "List Skills by Role",
    description:
      "List Law Firm Skills for one role (solo, managing-partner, or legal-ops) or all of them. Each skill appears once with its roles.",
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        role: {
          type: "string",
          description: "solo, managing-partner, legal-ops, or all. Defaults to all."
        }
      },
      additionalProperties: false
    },
    outputSchema: outputSchema(LIST_BY_ROLE_OUTPUT_PROPERTIES)
  }
];

// Preview-only switch for the get_skill body (SKILL_BODY_MODE): "text" puts
// the SKILL.md only in the text block, "structured" only in
// structuredContent. The default, "both", is what production serves.
function toolsFor(cfg) {
  if (cfg.skillBodyMode !== "text") return TOOLS;
  return TOOLS.map((tool) =>
    tool.name === "get_skill"
      ? { ...tool, outputSchema: outputSchema(GET_SKILL_OUTPUT_PROPERTIES, ["skill_md"]) }
      : tool
  );
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "MCP-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400"
};

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function emptyResponse(status, extraHeaders = {}) {
  return new Response(null, {
    status,
    headers: {
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function rpcError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: "2.0", id: id ?? null, error };
}

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function ttlSeconds(env) {
  const parsed = Number(env.CACHE_TTL_SECONDS || 600);
  if (!Number.isFinite(parsed) || parsed < 1) return 600;
  return Math.min(Math.max(Math.floor(parsed), 60), 900);
}

// How long one upstream read (headers and body) may take before the Worker
// gives up on that source. Clamped so a bad setting cannot remove the limit.
function fetchTimeoutMs(env) {
  const parsed = Number(env.FETCH_TIMEOUT_MS);
  if (!Number.isFinite(parsed)) return 4000;
  return Math.min(Math.max(Math.floor(parsed), 50), 10000);
}

function configFromEnv(env = {}) {
  return {
    skillsJsonUrl: env.SKILLS_JSON_URL || "https://lawfirmskills.com/skills.json",
    skillsJsonFallbackUrl: env.SKILLS_JSON_FALLBACK_URL || "",
    catalogJsonUrl: env.CATALOG_JSON_URL || "https://lawfirmskills.com/_data/catalog.json",
    catalogJsonFallbackUrl: env.CATALOG_JSON_FALLBACK_URL || "",
    skillMdBaseUrl: env.SKILL_MD_BASE_URL || "https://lawfirmskills.com/.well-known/agent-skills",
    skillMdFallbackBaseUrl: env.SKILL_MD_FALLBACK_BASE_URL || "",
    siteOrigin: (env.SITE_ORIGIN || "https://lawfirmskills.com").replace(/\/$/, ""),
    githubRepo: (env.GITHUB_REPO || "https://github.com/sammollaei/law-firm-skills").replace(/\/$/, ""),
    cacheTtl: ttlSeconds(env),
    skillBodyMode: SKILL_BODY_MODES.has(env.SKILL_BODY_MODE) ? env.SKILL_BODY_MODE : "both",
    fetchTimeoutMs: fetchTimeoutMs(env)
  };
}

function pageFor(slug) {
  return PAGE_EXCEPTIONS[slug] || `${slug}.html`;
}

function webUrl(siteOrigin, slug) {
  return `${siteOrigin}/${pageFor(slug)}`;
}

function sourceUrl(githubRepo, slug) {
  return `${githubRepo}/blob/main/skills/${slug}/SKILL.md`;
}

function publicRoles(roles) {
  return (roles || []).map((role) => PUBLIC_ROLES[role] || role);
}

function resolveSlug(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().replace(/^\/+/, "").replace(/\.md$/i, "");
  if (!trimmed) return "";
  return SLUG_ALIASES[trimmed] || SLUG_ALIASES[trimmed.toLowerCase()] || trimmed;
}

function resolveRole(raw, { allowAll = false } = {}) {
  if (raw === undefined || raw === null || raw === "") return allowAll ? "all" : null;
  if (typeof raw !== "string") return undefined;
  const key = raw.trim().toLowerCase();
  const mapped = ROLE_ALIASES[key];
  if (!mapped) return undefined;
  if (mapped === "all" && !allowAll) return undefined;
  return mapped;
}

function skillSummary(skill, catalogEntry, cfg) {
  const roles = publicRoles(skill.roles || catalogEntry?.roles || []);
  return {
    slug: skill.name,
    title: skill.title || catalogEntry?.title || skill.name,
    summary: skill.description || catalogEntry?.when || "",
    roles,
    estimated_minutes: skill.estimated_minutes ?? catalogEntry?.estimated_minutes ?? null,
    category: skill.category || catalogEntry?.category || null,
    web_url: skill.page || webUrl(cfg.siteOrigin, skill.name),
    github_url: skill.source || sourceUrl(cfg.githubRepo, skill.name)
  };
}

// A list summary: whole sentences when one ends between half and the full
// limit, otherwise cut at a word with "...". Never longer than the limit.
function shortSummary(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= SUMMARY_MAX_CHARS) return clean;
  const window = clean.slice(0, SUMMARY_MAX_CHARS + 1);
  let sentenceEnd = -1;
  for (const match of window.matchAll(/[.!?](?=\s)/g)) {
    if (match.index + 1 <= SUMMARY_MAX_CHARS) sentenceEnd = match.index + 1;
  }
  if (sentenceEnd >= SUMMARY_MAX_CHARS / 2) return clean.slice(0, sentenceEnd);
  const cut = clean.slice(0, SUMMARY_MAX_CHARS - 3);
  const space = cut.lastIndexOf(" ");
  const base = space >= SUMMARY_MAX_CHARS / 2 ? cut.slice(0, space) : cut;
  return `${base.replace(/[\s,;:.]+$/, "")}...`;
}

function listRow(skill, catalogEntry) {
  return {
    slug: skill.name,
    title: skill.title || catalogEntry?.title || skill.name,
    summary: shortSummary(skill.description || catalogEntry?.when || ""),
    roles: publicRoles(skill.roles || catalogEntry?.roles || []),
    estimated_minutes: skill.estimated_minutes ?? catalogEntry?.estimated_minutes ?? null,
    category: skill.category || catalogEntry?.category || null
  };
}

// undefined means the caller sent something that is not a count.
function resolveLimit(raw) {
  if (raw === undefined || raw === null || raw === "") return MAX_LIST_ROWS;
  const value = typeof raw === "string" && /^\d{1,6}$/.test(raw.trim()) ? Number(raw.trim()) : raw;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return undefined;
  return Math.min(value, MAX_LIST_ROWS);
}

function upstreamError(message, extra = {}) {
  return Object.assign(new Error(message), { status: 502, upstream: true, ...extra });
}

const CACHE_OP_TIMEOUT_MS = 500;

// Resolve to the promise's value, or to null if it rejects or takes too long.
function bounded(promise, ms) {
  let timer;
  const limit = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  const guarded = Promise.resolve(promise).catch(() => null);
  return Promise.race([guarded, limit]).finally(() => clearTimeout(timer));
}

// Run a cache write or delete without letting it fail the answer or hold it
// for long. With waitUntil the work continues after the answer; without it
// (tests, local runs) the work gets a short bounded wait.
async function background(ctx, start) {
  let work;
  try {
    work = Promise.resolve(start()).catch(() => {});
  } catch {
    return;
  }
  if (ctx && typeof ctx.waitUntil === "function") {
    try {
      ctx.waitUntil(work);
      return;
    } catch {
      // Fall through to the bounded wait.
    }
  }
  await bounded(work, CACHE_OP_TIMEOUT_MS);
}

// Fetch text and return it only when isValid accepts it. Only a validated
// body is cached, and a cached body is validated again before it is used, so
// an upstream error page can never be stored or served as content.
async function cachedText(url, cfg, ctx, fetchImpl, isValid) {
  const cacheTtl = cfg.cacheTtl;
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(url, { method: "GET" });
  if (cache) {
    // The cache is an optimisation. A cache read that fails or stalls counts
    // as a miss, and a cached body that fails validation is dropped.
    const cachedBody = await bounded(
      (async () => {
        const hit = await cache.match(cacheKey);
        return hit ? hit.text() : null;
      })(),
      CACHE_OP_TIMEOUT_MS
    );
    if (typeof cachedBody === "string") {
      if (isValid(cachedBody)) return cachedBody;
      await background(ctx, () => cache.delete(cacheKey));
    }
  }
  // One deadline covers the request and the body read. The abort signal stops
  // a real fetch; the race also bounds a source that ignores the signal.
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(upstreamError(`Upstream timed out after ${cfg.fetchTimeoutMs} ms for ${url}`));
    }, cfg.fetchTimeoutMs);
  });
  const read = (async () => {
    let response;
    try {
      response = await fetchImpl(url, {
        method: "GET",
        headers: { Accept: "application/json, text/plain, text/markdown;q=0.9, */*;q=0.8" },
        signal: controller.signal
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw upstreamError(`Upstream fetch failed for ${url}: ${message}`);
    }
    if (!response.ok) {
      throw upstreamError(`Upstream ${response.status} for ${url}`, { upstreamStatus: response.status });
    }
    let text;
    try {
      text = await response.text();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw upstreamError(`Upstream body read failed for ${url}: ${message}`);
    }
    return { text, contentType: response.headers.get("Content-Type") };
  })();
  read.catch(() => {});
  let body;
  let contentType;
  try {
    ({ text: body, contentType } = await Promise.race([read, deadline]));
  } finally {
    clearTimeout(timer);
  }
  if (!isValid(body)) {
    throw upstreamError(`Upstream body was not valid for ${url}`);
  }
  if (cache) {
    const stored = new Response(body, {
      status: 200,
      headers: {
        "Content-Type": contentType || "text/plain; charset=utf-8",
        "Cache-Control": `public, max-age=${cacheTtl}`
      }
    });
    await background(ctx, () => cache.put(cacheKey, stored));
  }
  return body;
}

// Try each source in order and return the first validated body.
async function firstValidText(urls, cfg, ctx, fetchImpl, isValid) {
  let lastError;
  for (const url of urls.filter(Boolean)) {
    try {
      return await cachedText(url, cfg, ctx, fetchImpl, isValid);
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError && lastError.upstream) throw lastError;
  const reason = lastError instanceof Error ? lastError.message : "No upstream source is configured";
  throw upstreamError(`No source returned a valid body: ${reason}`);
}

async function readSkillsArrayJson(urls, label, cfg, ctx, fetchImpl) {
  let text;
  try {
    text = await firstValidText(urls, cfg, ctx, fetchImpl, (body) => parseSkillsArrayJson(body) !== null);
  } catch (error) {
    throw upstreamError(`${label} is unavailable: ${error instanceof Error ? error.message : String(error)}`);
  }
  return parseSkillsArrayJson(text);
}

async function loadCatalog(cfg, ctx, fetchImpl) {
  const [skillsDoc, catalogDoc] = await Promise.all([
    readSkillsArrayJson([cfg.skillsJsonUrl, cfg.skillsJsonFallbackUrl], "skills.json", cfg, ctx, fetchImpl),
    readSkillsArrayJson([cfg.catalogJsonUrl, cfg.catalogJsonFallbackUrl], "catalog.json", cfg, ctx, fetchImpl)
  ]);
  const catalogByName = new Map(catalogDoc.skills.map((entry) => [entry.name, entry]));
  return { skillsDoc, catalogDoc, catalogByName };
}

function findSkill(skills, slug) {
  return skills.find((skill) => skill.name === slug) || null;
}

function matchesQuery(skill, catalogEntry, query) {
  if (!query) return true;
  const hay = [
    skill.name,
    skill.title,
    skill.description,
    skill.category,
    catalogEntry?.title,
    catalogEntry?.when,
    catalogEntry?.audience
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => hay.includes(part));
}

function requireObject(params, method) {
  if (params === undefined || params === null) return {};
  if (typeof params !== "object" || Array.isArray(params)) {
    const error = new Error(`${method} params must be an object`);
    error.rpc = { code: -32602, message: "Invalid params", data: { method } };
    throw error;
  }
  return params;
}

function toolArgs(params) {
  const body = requireObject(params, "tools/call");
  if (typeof body.name !== "string" || !body.name) {
    const error = new Error("tools/call requires a tool name");
    error.rpc = { code: -32602, message: "Invalid params", data: { missing: "name" } };
    throw error;
  }
  const args = body.arguments === undefined || body.arguments === null ? {} : body.arguments;
  if (typeof args !== "object" || Array.isArray(args)) {
    const error = new Error("tools/call arguments must be an object");
    error.rpc = { code: -32602, message: "Invalid params", data: { field: "arguments" } };
    throw error;
  }
  return { name: body.name, args };
}

function missingSlugError() {
  const error = new Error("Missing required argument: slug");
  error.rpc = { code: -32602, message: "Invalid params", data: { missing: "slug" } };
  return error;
}

function unknownSlugError(slug) {
  const error = new Error(`Unknown skill slug: ${slug}`);
  error.rpc = { code: -32602, message: "Unknown skill slug", data: { slug } };
  return error;
}

async function loadSkillText(slug, cfg, ctx, fetchImpl) {
  const urls = [cfg.skillMdBaseUrl, cfg.skillMdFallbackBaseUrl]
    .filter(Boolean)
    .map((base) => `${base.replace(/\/$/, "")}/${slug}/SKILL.md`);
  return firstValidText(urls, cfg, ctx, fetchImpl, (body) => isSkillMarkdown(body, slug));
}

const TOOL_NAMES = new Set(TOOLS.map((tool) => tool.name));

async function callTool(name, args, cfg, ctx, fetchImpl) {
  // Checks that need no published file run first, so a bad call gets its own
  // error even while a source is down.
  if (!TOOL_NAMES.has(name)) {
    const error = new Error(`Unknown tool: ${name}`);
    error.rpc = { code: -32601, message: "Unknown tool", data: { name } };
    throw error;
  }
  if ((name === "get_skill" || name === "get_fictional_example") && (typeof args.slug !== "string" || !args.slug.trim())) {
    throw missingSlugError();
  }
  const limit = name === "search_skills" ? resolveLimit(args.limit) : MAX_LIST_ROWS;
  if (limit === undefined) {
    const error = new Error("Invalid limit");
    error.rpc = {
      code: -32602,
      message: "Invalid params",
      data: { limit: args.limit, allowed: `a whole number from 1 to ${MAX_LIST_ROWS}` }
    };
    throw error;
  }

  const { skillsDoc, catalogByName } = await loadCatalog(cfg, ctx, fetchImpl);

  if (name === "search_skills") {
    const role = resolveRole(args.role);
    if (args.role !== undefined && args.role !== null && args.role !== "" && role === undefined) {
      const error = new Error("Unknown role");
      error.rpc = {
        code: -32602,
        message: "Invalid params",
        data: { role: args.role, allowed: ["solo", "managing-partner", "legal-ops"] }
      };
      throw error;
    }
    const category = (args.category || args.workflow || "").toString().trim().toLowerCase();
    const query = typeof args.query === "string" ? args.query.trim() : "";
    const matches = skillsDoc.skills
      .filter((skill) => {
        const catalogEntry = catalogByName.get(skill.name);
        if (role && !(skill.roles || []).includes(role)) return false;
        if (category && String(skill.category || "").toLowerCase() !== category) return false;
        return matchesQuery(skill, catalogEntry, query);
      })
      .map((skill) => listRow(skill, catalogByName.get(skill.name)));
    const skills = matches.slice(0, limit);
    return {
      count: skills.length,
      total: matches.length,
      skills,
      notice: REVIEW_NOTICE
    };
  }

  if (name === "get_skill") {
    if (typeof args.slug !== "string" || !args.slug.trim()) throw missingSlugError();
    const slug = resolveSlug(args.slug);
    const skill = findSkill(skillsDoc.skills, slug);
    if (!skill) throw unknownSlugError(args.slug);
    const catalogEntry = catalogByName.get(slug);
    const text = await loadSkillText(slug, cfg, ctx, fetchImpl);
    return {
      ...skillSummary(skill, catalogEntry, cfg),
      skill_md: text,
      metadata: {
        name: skill.name,
        title: skill.title || catalogEntry?.title || skill.name,
        category: skill.category || catalogEntry?.category || null,
        version: skill.version || skillsDoc.version || null,
        roles: publicRoles(skill.roles),
        estimated_minutes: skill.estimated_minutes ?? catalogEntry?.estimated_minutes ?? null,
        sensitive_data_warning: skill.sensitive_data_warning === true,
        license: skillsDoc.license || "MIT",
        publisher: skillsDoc.publisher || "Sam Mollaei"
      },
      notice: REVIEW_NOTICE,
      publisher: PUBLISHER_LINE
    };
  }

  if (name === "get_fictional_example") {
    if (typeof args.slug !== "string" || !args.slug.trim()) throw missingSlugError();
    const slug = resolveSlug(args.slug);
    const skill = findSkill(skillsDoc.skills, slug);
    const catalogEntry = catalogByName.get(slug);
    if (!skill || !catalogEntry) throw unknownSlugError(args.slug);
    const text = await loadSkillText(slug, cfg, ctx, fetchImpl);
    const lookFor = Array.isArray(catalogEntry.lookFor) ? catalogEntry.lookFor : [];
    const example = catalogEntry.example || "";
    const combined = [
      text.trim(),
      "",
      "## Fictional example",
      "",
      example,
      "",
      "## What good output looks like",
      "",
      ...lookFor.map((item) => `- ${item}`),
      "",
      REVIEW_NOTICE
    ].join("\n");
    return {
      ...skillSummary(skill, catalogEntry, cfg),
      fictional_example: example,
      what_good_output_looks_like: lookFor,
      will_not: Array.isArray(catalogEntry.willNot) ? catalogEntry.willNot : [],
      combined_prompt: combined,
      notice: REVIEW_NOTICE,
      sensitive_data_warning:
        "Do not paste or upload health records, Social Security numbers, card numbers or passwords. Remove them first."
    };
  }

  if (name === "list_by_role") {
    const role = resolveRole(args.role, { allowAll: true });
    if (role === undefined) {
      const error = new Error("Unknown role");
      error.rpc = {
        code: -32602,
        message: "Invalid params",
        data: { role: args.role, allowed: ["solo", "managing-partner", "legal-ops", "all"] }
      };
      throw error;
    }
    // Each skill once, with its roles. "all" used to repeat a skill under
    // every role it has, which tripled the answer.
    const skills = skillsDoc.skills
      .filter((skill) => role === "all" || (skill.roles || []).includes(role))
      .map((skill) => listRow(skill, catalogByName.get(skill.name)));
    return {
      role: role === "all" ? "all" : PUBLIC_ROLES[role],
      count: skills.length,
      skills,
      notice: REVIEW_NOTICE
    };
  }

  const error = new Error(`Unknown tool: ${name}`);
  error.rpc = { code: -32601, message: "Unknown tool", data: { name } };
  throw error;
}

// The text block is the same JSON as structuredContent, for clients that read
// only text. It is compact: indentation added about a third to every answer.
function toolResult(payload, name, cfg) {
  if (name === "get_skill" && cfg.skillBodyMode === "text") {
    const { skill_md: body, ...rest } = payload;
    return { content: [{ type: "text", text: body }], structuredContent: rest, isError: false };
  }
  if (name === "get_skill" && cfg.skillBodyMode === "structured") {
    const { skill_md: _body, ...rest } = payload;
    const pointer = { ...rest, skill_md: "The SKILL.md text is in structuredContent.skill_md." };
    return {
      content: [{ type: "text", text: JSON.stringify(pointer) }],
      structuredContent: payload,
      isError: false
    };
  }
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    structuredContent: payload,
    isError: false
  };
}

// A published file could not be loaded or failed validation. The caller gets
// a tool error it can read and retry, never a failed body presented as content.
function unavailableResult() {
  const message = "Law Firm Skills content is temporarily unavailable. Try again in a minute.";
  return {
    content: [{ type: "text", text: message }],
    structuredContent: { error: "upstream_unavailable", message, retryable: true },
    isError: true
  };
}

async function handleRpc(message, cfg, ctx, fetchImpl) {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return rpcError(null, -32600, "Invalid Request");
  }
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return rpcError(message.id ?? null, -32600, "Invalid Request");
  }

  const isNotification = !Object.prototype.hasOwnProperty.call(message, "id");
  const id = isNotification ? undefined : message.id;

  try {
    if (message.method === "notifications/initialized" || message.method === "initialized") {
      return null;
    }
    if (isNotification) return null;

    if (message.method === "initialize") {
      const params = requireObject(message.params, "initialize");
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : DEFAULT_PROTOCOL;
      const protocolVersion = KNOWN_PROTOCOLS.has(requested) ? requested : DEFAULT_PROTOCOL;
      return rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: SERVER_NAME,
          title: "Law Firm Skills",
          version: SERVER_VERSION
        },
        instructions:
          "Read-only catalog of Law Firm Skills by Sam Mollaei. Use fictional examples. " + REVIEW_NOTICE
      });
    }

    if (message.method === "ping") {
      return rpcResult(id, {});
    }

    if (message.method === "tools/list") {
      return rpcResult(id, { tools: toolsFor(cfg) });
    }

    if (message.method === "tools/call") {
      const { name, args } = toolArgs(message.params);
      let payload;
      try {
        payload = await callTool(name, args, cfg, ctx, fetchImpl);
      } catch (error) {
        // Errors meant for the caller (bad arguments, unknown tool or slug)
        // pass through. Anything else, expected or not, is the same retry
        // message: no internal detail reaches the client.
        if (error && error.rpc) throw error;
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          JSON.stringify({
            message: error && error.upstream ? "mcp upstream unavailable" : "mcp tool call failed",
            tool: name,
            error: detail
          })
        );
        return rpcResult(id, unavailableResult());
      }
      return rpcResult(id, toolResult(payload, name, cfg));
    }

    return rpcError(id, -32601, "Method not found", { method: message.method });
  } catch (error) {
    if (error && error.rpc) {
      return rpcError(id, error.rpc.code, error.rpc.message, error.rpc.data);
    }
    const detail = error instanceof Error ? error.message : String(error);
    console.error(JSON.stringify({ message: "mcp handler error", error: detail }));
    return rpcError(id, -32603, "Internal error", { detail });
  }
}

function metadataPayload(cfg) {
  return {
    name: "Law Firm Skills MCP",
    publisher: "Sam Mollaei",
    license: "MIT",
    version: SERVER_VERSION,
    protocol: "mcp-streamable-http",
    endpoint: "/mcp",
    auth: "none",
    read_only: true,
    tools: TOOLS.map((tool) => tool.name),
    catalog: cfg.skillsJsonUrl,
    notice: REVIEW_NOTICE,
    publisher_line: PUBLISHER_LINE
  };
}

export async function handleRequest(request, env = {}, ctx = {}, fetchImpl = fetch) {
  const url = new URL(request.url);
  const cfg = configFromEnv(env);

  if (request.method === "OPTIONS") {
    return emptyResponse(204);
  }

  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "")) {
    return jsonResponse(metadataPayload(cfg));
  }

  if (request.method === "GET" && url.pathname === "/health") {
    return jsonResponse({
      ok: true,
      status: "ok",
      service: SERVER_NAME,
      version: SERVER_VERSION,
      read_only: true,
      auth: "none"
    });
  }

  if (url.pathname !== "/mcp") {
    return jsonResponse({ error: "Not found" }, 404);
  }

  if (request.method === "GET") {
    return jsonResponse(
      {
        error: "Use POST /mcp with a JSON-RPC 2.0 body.",
        endpoint: "/mcp"
      },
      405,
      { Allow: "POST, OPTIONS" }
    );
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "POST, OPTIONS" });
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return jsonResponse(rpcError(null, -32700, "Parse error"), 400);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return jsonResponse(rpcError(null, -32700, "Parse error"), 400);
  }

  if (Array.isArray(parsed)) {
    if (!parsed.length) {
      return jsonResponse(rpcError(null, -32600, "Invalid Request"), 400);
    }
    const replies = [];
    for (const item of parsed) {
      const reply = await handleRpc(item, cfg, ctx, fetchImpl);
      if (reply) replies.push(reply);
    }
    if (!replies.length) return emptyResponse(202);
    return jsonResponse(replies);
  }

  const reply = await handleRpc(parsed, cfg, ctx, fetchImpl);
  if (!reply) return emptyResponse(202);
  return jsonResponse(reply);
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx, fetch);
  }
};
