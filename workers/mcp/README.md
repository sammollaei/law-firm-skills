# Law Firm Skills MCP Worker

Zero-auth, read-only remote MCP server for the 24 Law Firm Skills.

Published by Sam Mollaei. MIT License.

Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.

This Worker is designed to serve at `https://mcp.lawfirmskills.com` after it is deployed and DNS is ready. Until then, `wrangler deploy` publishes a `*.workers.dev` preview URL. The public website `https://lawfirmskills.com` stays static GitHub Pages.

The server stores no prompts, cookies, accounts, or client files. It reads published catalog files and `SKILL.md` sources, then returns them.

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
| `search_skills` | Search by optional `query`, `role` (`solo`, `managing-partner`, `legal-ops`), or `category` / `workflow`. |
| `get_skill` | Fetch one skill by `slug`, including full `SKILL.md` text. `meeting` and `meeting-review` both resolve to the meeting skill. |
| `get_fictional_example` | Return the fictional sample input, what good output looks like, and a ready-to-paste combined prompt. |
| `list_by_role` | List skills for `solo`, `managing-partner`, `legal-ops`, or `all`. |

## Verify with curl

Replace the host with your local or `workers.dev` URL.

```sh
curl -sS http://127.0.0.1:8787/health

curl -sS http://127.0.0.1:8787/

curl -sS http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'

curl -sS http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

curl -sS http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_skills","arguments":{"query":"morning","role":"solo"}}}'

curl -sS http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_skill","arguments":{"slug":"meeting-review"}}}'

curl -sS http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"get_fictional_example","arguments":{"slug":"decide"}}}'

curl -sS http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"list_by_role","arguments":{"role":"legal-ops"}}}'
```

## Deploy

Do not deploy from this draft change until the Worker is reviewed.

```sh
npx wrangler login
npx wrangler deploy
```

That publishes `https://law-firm-skills-mcp.<account>.workers.dev`. Confirm `/health` and the curl commands above on that URL before attaching a custom domain.

### DNS for mcp.lawfirmskills.com

`wrangler.toml` leaves the custom domain commented so deploy still works on `workers.dev` before DNS moves.

1. Keep `lawfirmskills.com` on GitHub Pages for the static site.
2. Add `mcp.lawfirmskills.com` only after the Worker is verified.
3. DNS options:
   - Move the `lawfirmskills.com` zone to Cloudflare, then uncomment the Custom Domain block in `wrangler.toml` and redeploy.
   - Or keep GitHub Pages DNS and add a CNAME for `mcp` that points at the Worker hostname after the zone is on Cloudflare.
4. Do not point the apex `lawfirmskills.com` at this Worker. The apex remains the static site.

After the hostname works, a later change can add live site links. This Worker package does not update the homepage, installation guide, or agent card.

## Configuration

`wrangler.toml` `[vars]` set the upstream URLs and cache TTL (default 600 seconds). Tests override those URLs with local fixtures.

Upstream reads use `fetch` with `cf.cacheTtl` and the Cache API when the runtime provides `caches.default`.

## License

MIT. See `LICENSE` in this folder and the repository root. Preserve the copyright notice for Sam Mollaei.
