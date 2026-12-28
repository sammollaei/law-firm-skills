# Law Firm Skills MCP Worker

Zero-auth, read-only remote MCP server for the 24 Law Firm Skills.

Published by Sam Mollaei. MIT License.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

This Worker is live at `https://mcp.lawfirmskills.com` as a Cloudflare Workers Custom Domain. The MCP endpoint is `https://mcp.lawfirmskills.com/mcp`. Health check: `https://mcp.lawfirmskills.com/health`. `wrangler deploy` can still publish a `*.workers.dev` preview URL. The public website `https://lawfirmskills.com` stays static GitHub Pages.

The server stores no prompts, cookies, accounts, or client files. It reads published catalog files and `SKILL.md` sources, then returns them.

Skill text and both catalog files are read from `https://lawfirmskills.com` (the published site). `raw.githubusercontent.com` is only a fallback. Every body is validated before it is used or cached: a skill must be frontmatter whose `name` is the requested slug, and a catalog file must be JSON with a `skills` array. If no source returns a valid body, the tool call returns `isError: true` with a retry message.

## Local development

From this directory:

```sh
npm test
npx wrangler dev
```

`npm test` uses the repository's real `docs/skills.json`, `docs/_data/catalog.json`, and `skills/*/SKILL.md` files through a local fixture fetch. It does not need Cloudflare credentials.

`npx wrangler dev` serves:

- `GET http://127.0.0.1:8787/`
- `GET http://127.0.0.1:8787/health`
- `POST http://127.0.0.1:8787/mcp`

## Tools

| Tool | Purpose |
|---|---|
| `search_skills` | Search by optional `query`, `role` (`solo`, `managing-partner`, `legal-ops`), or `category` / `workflow`. Optional `limit` (1 to 24). Returns `count`, `total` and short rows: `slug`, `title`, `summary`, `roles`, `estimated_minutes`, `category`. |
| `get_skill` | Fetch one skill by `slug`, including full `SKILL.md` text. `meeting` and `meeting-review` both resolve to the meeting skill. |
| `get_fictional_example` | Return the fictional sample input, what good output looks like, and a ready-to-paste combined prompt. |
| `list_by_role` | List skills for `solo`, `managing-partner`, `legal-ops`, or `all`. Each skill appears once with its roles, in the same short rows. |

List rows carry no links. Call `get_skill` for the full text, `web_url` and `github_url`. Every tool declares an `outputSchema`, and each answer is sent as a text block plus matching `structuredContent`.

## Verify with curl

Use the live host below, or replace it with a local or `workers.dev` URL.

```sh
curl -sS https://mcp.lawfirmskills.com/health

curl -sS https://mcp.lawfirmskills.com/

curl -sS https://mcp.lawfirmskills.com/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'

curl -sS https://mcp.lawfirmskills.com/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

curl -sS https://mcp.lawfirmskills.com/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_skills","arguments":{"query":"morning","role":"solo","limit":3}}}'

curl -sS https://mcp.lawfirmskills.com/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_skill","arguments":{"slug":"meeting-review"}}}'

curl -sS https://mcp.lawfirmskills.com/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"get_fictional_example","arguments":{"slug":"decide"}}}'

curl -sS https://mcp.lawfirmskills.com/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"list_by_role","arguments":{"role":"legal-ops"}}}'
```

## Deploy

```sh
npx wrangler login
npx wrangler deploy
```

That publishes `https://law-firm-skills-mcp.<account>.workers.dev`. Production traffic uses the Cloudflare Workers Custom Domain `mcp.lawfirmskills.com`. After a production deploy, confirm `https://mcp.lawfirmskills.com/health` and the curl commands above.

### mcp.lawfirmskills.com

1. Keep `lawfirmskills.com` on GitHub Pages for the static site.
2. `mcp.lawfirmskills.com` is live as a Cloudflare Workers Custom Domain.
3. Do not point the apex `lawfirmskills.com` at this Worker. The apex remains the static site.

This Worker package does not update the homepage, installation guide, or agent card.

## Configuration

`wrangler.toml` `[vars]` set the upstream URLs and cache TTL (default 600 seconds). Tests override those URLs with local fixtures.

Upstream reads use `fetch` with `cf.cacheTtl` and the Cache API when the runtime provides `caches.default`.

## License

MIT. See `LICENSE` in this folder and the repository root. Preserve the copyright notice for Sam Mollaei.
