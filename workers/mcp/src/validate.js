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

// Both catalog files are an object with a skills array whose every entry is
// an object with a non-empty string name.
export function parseSkillsArrayJson(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return null;
  }
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.skills) || doc.skills.length === 0) return null;
  for (const entry of doc.skills) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    if (typeof entry.name !== "string" || !entry.name) return null;
  }
  return doc;
}
