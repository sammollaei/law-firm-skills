/**
 * Validation for upstream bodies. Kept out of index.js so the Worker module
 * exports only its handlers.
 * Published by Sam Mollaei. MIT License.
 */

// A skill file is YAML frontmatter whose name is the requested slug. Anything
// else (an HTML error page, an empty body, another skill) is not a skill.
export function isSkillMarkdown(text, slug) {
  if (typeof text !== "string") return false;
  const body = text.replace(/^\uFEFF/, "");
  if (!/^---\r?\n/.test(body)) return false;
  const end = body.indexOf("\n---", 4);
  if (end === -1) return false;
  const name = body.slice(0, end).match(/^name:[ \t]*["']?([A-Za-z0-9-]+)["']?[ \t]*\r?$/m);
  return Boolean(name) && name[1] === slug;
}

export function parseSkillsArrayJson(text) {
  try {
    const doc = JSON.parse(text);
    return doc && Array.isArray(doc.skills) ? doc : null;
  } catch {
    return null;
  }
}
