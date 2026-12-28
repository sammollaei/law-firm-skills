/**
 * Validation for upstream bodies. Kept out of index.js so the Worker module
 * exports only its handlers.
 * Published by Sam Mollaei. MIT License.
 */

// A skill file is YAML frontmatter whose name is the requested slug, closed by
// a line that is exactly "---", followed by instructions. Anything else (an
// HTML error page, an empty or cut-off body, another skill) is not a skill.
export function isSkillMarkdown(text, slug) {
  if (typeof text !== "string" || typeof slug !== "string" || !slug) return false;
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0] !== "---") return false;
  const close = lines.indexOf("---", 1);
  if (close === -1) return false;
  const names = lines.slice(1, close).filter((line) => /^name:/.test(line));
  if (names.length !== 1) return false;
  const value = names[0].slice(5).trim();
  const quoted = value.match(/^(["'])(.*)\1$/);
  const name = quoted ? quoted[2] : value;
  if (!/^[A-Za-z0-9-]+$/.test(name) || name !== slug) return false;
  return lines.slice(close + 1).some((line) => line.trim() !== "");
}

const STRING_FIELDS = [
  "category", "title", "description", "page", "markdown", "skill_md", "source", "version",
  "updated", "audience", "when", "example", "privacy"
];
const STRING_LIST_FIELDS = ["roles", "lookFor", "willNot", "related"];
const BOOLEAN_FIELDS = ["sensitive_data_warning", "has_fictional_example", "featured"];

function present(value) {
  return value !== undefined && value !== null;
}

// One catalog entry: an object with a non-empty string name. Every other
// field the Worker reads is optional, but when present it must have the type
// the Worker expects, so no later step can fail on its shape.
function isCatalogEntry(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  if (typeof entry.name !== "string" || !entry.name) return false;
  for (const field of STRING_FIELDS) {
    if (present(entry[field]) && typeof entry[field] !== "string") return false;
  }
  for (const field of STRING_LIST_FIELDS) {
    if (!present(entry[field])) continue;
    if (!Array.isArray(entry[field]) || entry[field].some((item) => typeof item !== "string")) return false;
  }
  for (const field of BOOLEAN_FIELDS) {
    if (present(entry[field]) && typeof entry[field] !== "boolean") return false;
  }
  if (present(entry.estimated_minutes) && !Number.isFinite(entry.estimated_minutes)) return false;
  return true;
}

// Both catalog files are an object with a non-empty skills array of valid
// entries. One bad entry rejects the whole file.
export function parseSkillsArrayJson(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return null;
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return null;
  if (!Array.isArray(doc.skills) || doc.skills.length === 0) return null;
  // Top-level fields the Worker passes into get_skill metadata.
  for (const field of ["version", "license", "publisher"]) {
    if (present(doc[field]) && typeof doc[field] !== "string") return null;
  }
  return doc.skills.every(isCatalogEntry) ? doc : null;
}
