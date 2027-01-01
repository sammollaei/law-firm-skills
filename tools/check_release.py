#!/usr/bin/env python3
"""Read-only structural checks for the explicit public release file set.

Uses Python's standard library. This is not a behavioral or legal review.
The metadata check intentionally covers this collection's conservative scalar
schema; a host's real YAML loader remains a separate compatibility check.
"""
from pathlib import Path
import json
import re
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
SKILLS = (
    "morning", "watch", "law-firm-build", "next", "link-review", "meeting", "friday",
    "todoist", "blind-spot", "decide", "evaluate-team", "email", "profit-plan",
    "follow-up", "scale-plan", "playbook", "verify", "meeting-prep", "handoff", "law-firm-setup",
    "ship-or-kill", "fix", "weekend", "learn-from-the-best",
)
VERSION = "0.5.9"
ROOT_FILES = {"README.md", "LICENSE", "THIRD_PARTY_NOTICES.md", "CONTRIBUTING.md", ".gitignore",
              "plugin.json", "gemini-extension.json", "skills.sh.json", ".claude-plugin/plugin.json",
              ".claude-plugin/marketplace.json", ".agents/plugins/marketplace.json", "assets/icon.svg", "assets/icon.png",
              ".github/workflows/site.yml"}
DOCS = {"installation.md", "configuration.md", "compatibility.md", "releases.md",
        "styles.css", "site.js", ".nojekyll", "robots.txt", "CNAME",
        "launch-kit.md", "validation.md", "claude-submission.md",
        "_data/catalog.json", "_data/lines.json",
        "preview-home.png", "preview-morning.png", "preview-meeting.png", "preview-handoff.png",
        "sam-mollaei.jpg", "icon.svg", "icon.png", "apple-touch-icon.png",
        "favicon-16.png", "favicon-32.png", "favicon-48.png", "site.webmanifest"}
INTERNAL = {"launch-kit.md", "validation.md", "claude-submission.md"}
MANIFEST = "docs/_data/generated-manifest.txt"
PREVIEWS = {f"docs/{name}" for name in (
    "preview-home.png", "preview-morning.png", "preview-meeting.png", "preview-handoff.png")}
LISTING_NAMES = ("daily-plan.png", "meeting-next-steps.png", "skill-catalog.png")
LISTING_PNGS = {f"{folder}/{name}" for folder in ("assets/listings", "docs/listings") for name in LISTING_NAMES}
LONG_DESCRIPTION = (
    "Plan your law firm's day, turn meeting notes into accountable next steps, review team commitments, "
    "and document repeatable processes. Includes 23 workflows plus guided setup. Start with supplied notes "
    "or use tools you have already authorized in your AI workspace. This skills-only package does not connect "
    "your email or case-management system. Financial workflows include optional Node.js helpers; script execution "
    "depends on the host. Independent verification needs a separately authorized reviewer and approved evidence packet. "
    "Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services. "
    "Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it."
)
DIRECTORY_URLS = {
    "websiteURL": "https://lawfirmskills.com/",
    "supportURL": "https://lawfirmskills.com/support.html",
    "privacyPolicyURL": "https://lawfirmskills.com/privacy.html",
    "termsOfServiceURL": "https://lawfirmskills.com/terms.html",
}
TOOLS = {"check_release.py", "build_release.py", "test_release.py", "build-site.mjs", "build-site.test.mjs"}
EVAL_CASES = tuple(f"{skill}-{kind}-{letter}" for skill in
                   ("morning", "meeting", "follow-up", "playbook", "decide")
                   for kind in ("direct", "indirect", "negative") for letter in ("a", "b")) + ("setup-first-run",
    "v050-ship-or-kill", "v050-fix", "v050-weekend", "v050-learn-from-the-best",
    "v040-morning-pages", "v040-email-authorship", "v040-watch-gap", "v040-handoff-proof",
    "v030-morning-premise", "v030-meeting-revision", "v030-email-literals",
    "v030-watch-local", "v030-team-window", "v030-meeting-prep-basic",
    "v030-meeting-prep-match", "v030-verify-unavailable", "v030-verify-coverage",
)
EXTRAS = {
    "verify": {"references/packet.md"},
    "watch": {"THIRD_PARTY_NOTICES.md", "UPSTREAM_LICENSE"},
    "evaluate-team": {"references/role-worksheet.md"},
    **{name: {"scripts/calculate.mjs", "scripts/calculate.test.mjs",
               "references/calculations.md", "examples/fictional-input.json"}
       for name in ("profit-plan", "scale-plan")},
}


def expected_files():
    result = set(ROOT_FILES)
    result.update(f"assets/listings/{name}" for name in LISTING_NAMES)
    result.update("docs/" + name for name in DOCS)
    result.update("internal/" + name for name in INTERNAL)
    result.update("tools/" + name for name in TOOLS)
    manifest = ROOT / MANIFEST
    if manifest.is_file():
        for line in manifest.read_text(encoding="utf-8").splitlines():
            if line.strip():
                result.add(line.strip())
    for name in EVAL_CASES:
        result.update(f"evals/{name}/{leaf}" for leaf in ("prompt.md", "graders/criteria.md"))
    for name in SKILLS:
        result.update("skills/" + name + "/" + leaf for leaf in
                      {"SKILL.md", "README.md", "LICENSE", "agents/openai.yaml"} | EXTRAS.get(name, set()))
    return result


def metadata(text):
    """Parse our narrow frontmatter without executing YAML tags or expansions."""
    match = re.match(r"\A---\n(.*?)\n---\n", text, re.S)
    if not match:
        raise ValueError("missing frontmatter")
    fields = {}
    for line in match.group(1).splitlines():
        if line.startswith("  "):
            if not re.fullmatch(r'  (author|version): [^\n]+', line):
                raise ValueError("unsupported metadata shape")
            continue
        key, sep, value = line.partition(": ")
        if line == "metadata:":
            continue
        if not sep or key not in {"name", "description", "license"} or key in fields:
            raise ValueError("unexpected or duplicate frontmatter field")
        fields[key] = value
    if set(fields) != {"name", "description", "license"}:
        raise ValueError("missing required collection metadata")
    return fields


def check(root=ROOT):
    root = Path(root).resolve()
    errors = []
    expected = expected_files()
    actual = set()
    for path in root.rglob("*"):
        rel = path.relative_to(root)
        if any(p in {".git", "__pycache__", "node_modules", ".wrangler"} for p in rel.parts):
            continue
        # workers/ is deployable source, not part of the plugin ZIP allowlist.
        if rel.parts and rel.parts[0] == "workers":
            continue
        if path.is_symlink():
            errors.append(f"symlink excluded: {rel}")
        elif path.is_file():
            actual.add(rel.as_posix())
    for item in sorted(actual - expected):
        errors.append(f"unexpected file (not read or packaged): {item}")
    for item in sorted(expected - actual):
        errors.append(f"missing file: {item}")
    # Unknown files are not read. In particular, never inspect a stray env or auth file.
    for item in sorted(expected & actual):
        path = root / item
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            continue
        if item.endswith(".png"):
            body = path.read_bytes()
            if body[:8] != b"\x89PNG\r\n\x1a\n" or len(body) < 33:
                errors.append(f"invalid PNG: {item}")
                continue
            width, height = struct.unpack(">II", body[16:24])
            if item == "docs/apple-touch-icon.png":
                if (width, height) != (180, 180):
                    errors.append(f"invalid PNG 180x180: {item}")
            elif item.endswith("icon.png"):
                if (width, height) != (512, 512):
                    errors.append(f"invalid PNG 512x512: {item}")
            elif item in {"docs/favicon-16.png", "docs/favicon-32.png", "docs/favicon-48.png"}:
                favicon_size = int(item.rsplit("-", 1)[1].split(".", 1)[0])
                if (width, height) != (favicon_size, favicon_size):
                    errors.append(f"invalid favicon PNG size: {item}")
            elif item in PREVIEWS:
                if (width, height) != (1200, 630):
                    errors.append(f"invalid PNG 1200x630: {item}")
            elif item in LISTING_PNGS:
                if len(body) > 256 * 1024:
                    errors.append(f"listing image over 256 KiB: {item}")
                if width < 600 or height < 400:
                    errors.append(f"listing image too small: {item}")
            else:
                errors.append(f"unclassified PNG: {item}")
            continue
        if item == "docs/sam-mollaei.jpg":
            body = path.read_bytes()
            if body[:3] != b"\xff\xd8\xff" or not 1024 <= len(body) <= 64 * 1024:
                errors.append(f"invalid publisher photo (JPEG, 1 to 64 KiB): {item}")
            continue
        if item == "docs/favicon.ico":
            body = path.read_bytes()
            if len(body) < 22 or body[2:4] != b"\x01\x00" or body[4:6] != b"\x03\x00":
                errors.append(f"invalid favicon.ico: {item}")
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeError, OSError):
            errors.append(f"unreadable text: {item}")
            continue
        if not text.isascii():
            errors.append(f"non-ASCII text: {item}")
        if path.suffix == ".json":
            try:
                json.loads(text)
            except ValueError:
                errors.append(f"invalid JSON: {item}")
        if item.endswith("agents/openai.yaml"):
            try:
                lines = text.splitlines()
                if lines[0] != "interface:" or len(lines) != 4:
                    raise ValueError("unexpected UI metadata shape")
                ui = {line.strip().split(": ", 1)[0]: json.loads(line.split(": ", 1)[1]) for line in lines[1:]}
                if set(ui) != {"display_name", "short_description", "default_prompt"}:
                    raise ValueError("unexpected UI keys")
                if not 25 <= len(ui["short_description"]) <= 64:
                    raise ValueError("short description must be 25-64 characters")
                if "$" + path.parents[1].name not in ui["default_prompt"]:
                    raise ValueError("default prompt must name this skill")
            except (ValueError, IndexError, TypeError) as exc:
                errors.append(f"invalid UI metadata: {item}: {exc}")
        # docs/SKILL.md is the site's setup file, not a skill in the collection.
        if path.name == "SKILL.md" and item != "docs/SKILL.md":
            try:
                fm = metadata(text)
                if fm["name"] != path.parent.name or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", fm["name"]):
                    errors.append(f"invalid name: {item}")
                if not 1 <= len(fm["description"]) <= 1024 or fm["license"] != "MIT":
                    errors.append(f"invalid description/license: {item}")
                # ": " or "#" in a description breaks strict YAML parsers and this repo's own line parsers.
                if ": " in fm["description"] or " #" in fm["description"] or fm["description"].startswith("#"):
                    errors.append(f"description must not contain ': ' or '#': {item}")
                if len(text.splitlines()) > 500:
                    errors.append(f"oversized entrypoint: {item}")
                if f'  version: "{VERSION}"' not in text:
                    errors.append(f"inconsistent skill version: {item}")
            except ValueError as exc:
                errors.append(f"metadata error: {item}: {exc}")
        if path.suffix == ".md":
            for target in re.findall(r"\]\(([^)]+)\)", text):
                if target.startswith(("https://", "http://", "#")):
                    continue
                target_path = target.split("#", 1)[0]
                resolved = (path.parent / target_path).resolve()
                if not resolved.is_relative_to(root) or not resolved.is_file():
                    errors.append(f"broken or escaping local link: {item}")
                if item.startswith("skills/") and not resolved.is_relative_to(path.parents[len(Path(item).parts) - 3]):
                    errors.append(f"skill depends on another folder: {item}")
    if not errors:
        plugin = json.loads((root / "plugin.json").read_text())
        claude = json.loads((root / ".claude-plugin/plugin.json").read_text())
        gemini = json.loads((root / "gemini-extension.json").read_text())
        marketplace = json.loads((root / ".claude-plugin/marketplace.json").read_text())
        interface = plugin["extensions"]["com.openai"]["interface"]
        if any(p["version"] != VERSION or p["name"] != "law-firm-skills" for p in (plugin, claude, gemini)):
            errors.append("plugin version or name mismatch")
        if marketplace["plugins"][0]["source"] != "./":
            errors.append("marketplace source must be this repository")
        for field in ("documentationUrl", "supportUrl", "privacyPolicyUrl", "termsOfServiceUrl"):
            if not isinstance(claude.get(field), str) or not claude[field].startswith("https://"):
                errors.append(f"missing or invalid Claude directory link: {field}")
        if claude.get("icon", "").removeprefix("./") not in expected:
            errors.append("Claude directory icon must reference a packaged file")
        if len(interface["displayName"]) > 30 or len(interface["shortDescription"]) > 30:
            errors.append("plugin display name or subtitle exceeds directory limit")
        prompts = interface["defaultPrompt"]
        if len(prompts) > 3 or any(len(p) > 128 for p in prompts):
            errors.append("invalid directory starter prompts")
        for value in (interface["composerIcon"], interface["logo"], plugin["extensions"]["com.openai"]["onboardingSkill"]):
            if value.removeprefix("./") not in expected:
                errors.append("plugin references an unpackaged file")
        if plugin.get("homepage") != "https://lawfirmskills.com/":
            errors.append("plugin homepage must be https://lawfirmskills.com/")
        for field, url in DIRECTORY_URLS.items():
            if interface.get(field) != url:
                errors.append(f"OpenAI directory URL must be {url}: {field}")
        if interface.get("longDescription") != LONG_DESCRIPTION:
            errors.append("OpenAI longDescription does not match the directory text")
        if "screenshots" in interface:
            errors.append("OpenAI upload rejects interface.screenshots; leave it out")
        groupings = json.loads((root / "skills.sh.json").read_text())["groupings"]
        grouped = [skill for group in groupings for skill in group["skills"]]
        if len(grouped) != len(SKILLS) or set(grouped) != set(SKILLS):
            errors.append("directory groups must cover every skill once")
        root_license = (root / "LICENSE").read_text(encoding="utf-8")
        if not root_license.endswith("\n") or root_license.endswith("\n\n"):
            errors.append("LICENSE must end with a single newline (remove trailing blank lines)")
        for name in SKILLS:
            skill_license = f"skills/{name}/LICENSE"
            skill_text = (root / skill_license).read_text(encoding="utf-8")
            if not skill_text.endswith("\n") or skill_text.endswith("\n\n"):
                errors.append(f"license must end with a single newline (copy root LICENSE): {skill_license}")
            elif skill_text != root_license:
                errors.append(f"license mismatch with root LICENSE (copy root LICENSE): {skill_license}")
    return errors


if __name__ == "__main__":
    issues = check()
    if issues:
        print("\n".join(issues), file=sys.stderr)
        raise SystemExit(1)
    print(f"PASS: {len(SKILLS)} standalone skills; {len(expected_files())} allowlisted files; metadata, local links, and licenses checked.")
