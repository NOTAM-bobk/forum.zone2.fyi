# zone2 feature board

Feature and bug report board for [zone2.fyi](https://zone2.fyi): post an idea or a bug, vote for what matters, and let the most wanted requests rise to the top.

**Live site:** [forum.zone2.fyi](https://forum.zone2.fyi)

## What it does

- **Search and filters** — search bar in the header, category chips, a collapsible **Categories** section in the side rail (open/close state is saved in the browser), and Top voted / Newest sorting.
- **Visuals** — soft blurred color at the page edges, an animated hero, staggered card entrances, vote and comment micro-animations, and a compact footer with a Back to top button. All motion respects `prefers-reduced-motion`.
- **Dynamic categories** — categories live in the `forum_categories` table, including the built-in **New feature** category. Built-in categories are seeded by `supabase/schema.sql`; anyone can add a new category while posting a request.
- **Requests and bug reports** — title, category (pick an existing one or add a new one), description, what problem it solves, plus a required checkbox confirming the request is new and not a duplicate. Signed-out users can add an optional display name and contact email. The form shows similar existing requests while you type and the server rejects duplicate titles.
- **Shared zone2.fyi sign-in** — when the browser has zone2.fyi login cookies (`zone2.*`), the Worker checks them against `https://zone2.fyi/api/auth/get-session`. The board then shows **Signed in as <name>**, and new requests are saved with that zone2 name and account id. Without cookies, the board is anonymous.
- **Voting** — one vote per browser per request, toggleable. The vote button sits on the right side of each request card. The most voted requests sort to the top, and all requests are sorted that way by default.
- **Comments** — open any request to read its comments and add your own (2–600 characters). Signed-in zone2.fyi users comment under their zone2 name; signed-out users can add an optional name. Each request card shows its comment count.
- **Shareable links** — filters and open requests are kept in the URL (`?q=`, `?category=`, `?sort=`, `?request=`), and the detail dialog has a copy-link button.
- **Anonymous identity** — an HttpOnly `z2_voter` cookie issued by the Worker for votes. No account is needed to vote.
- **Light moderation guardrails** — server-side validation at the edge and in Postgres, duplicate-title protection, and rate limits per client and per voter.

## Stack

- React 19, Vite 7, TypeScript
- Cloudflare Pages + Pages Functions (`functions/api/[[path]].ts`) for the app and `/api/*`
- Cloudflare Worker proxy (`worker/proxy.js`) for the custom domain, plus a single-Worker option (`worker/index.ts`)
- Supabase Postgres with RLS and RPC-only access (`supabase/schema.sql`)

## Project layout

```
src/                 React app (components, lib helpers, styles)
functions/api/       Pages Function that serves /api/* via worker/index.ts
worker/index.ts      API handler + Cloudflare Worker entry (local dev / single Worker)
worker/proxy.js      Edge proxy for forum.zone2.fyi -> Pages
supabase/schema.sql  Tables, indexes, RLS, and RPC functions
public/              Favicon and Pages headers file
wrangler.jsonc       Worker config (static assets + /api/*)
```

## Run locally

Requirements: Node 20+ and npm.

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor.
2. Install dependencies and add local secrets:

   ```bash
   npm install
   cp .dev.vars.example .dev.vars
   ```

   Fill in `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.dev.vars` (Project Settings → API). Use the **anon** key only; never put a service-role key in this project.

3. Start the app:

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000>. `wrangler dev` serves the built `dist/` assets and runs `worker/index.ts`; run `npm run build` first after frontend changes if you are not using `npm run preview`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local Worker + assets on port 3000 |
| `npm run build` | Typecheck, build the frontend, and dry-run bundle the Worker |
| `npm run preview` | Build, then run the local Worker |
| `npm run pages:build` | Typecheck and build the frontend only (`dist/`) |
| `npm run deploy` | Build and deploy the single Worker (API + assets) with Wrangler |
| `npm run typecheck` | TypeScript check only |

## API

| Route | Description |
| --- | --- |
| `GET /api/health` | `{ "ok": true }` |
| `GET /api/board` | All requests sorted by votes, `categories` (`[{ key, label }]`), `stats`, and `viewer` (`{ name }` when signed in with zone2.fyi, else `null`). Each request includes its `comments` (`[{ id, body, authorName, createdAt }]`). Sets the `z2_voter` cookie when missing. |
| `POST /api/requests` | Creates a request. Validates every field, requires `isNewRequest: true`, accepts `newCategory` (2–30 characters) to create a category, uses the zone2 account name when signed in, auto-votes for the author, rate-limits per client, voter, and account. |
| `POST /api/requests/:id/vote` | Toggles the current browser's vote and returns the new count. |
| `POST /api/requests/:id/comments` | Adds a comment (`body`, 2–600 characters; optional `authorName` when signed out). Uses the zone2 account name when signed in and returns `{ comment }`. |

Error responses use `{ "error": { "code", "message", "fields?" } }`.

## Data and security

- `forum_categories`, `forum_requests`, `forum_votes`, and `forum_comments` have RLS enabled and direct grants revoked from `anon` and `authenticated`. The browser only calls `forum_get_board`, `forum_create_request`, `forum_toggle_vote`, and `forum_add_comment`.
- All four functions are `SECURITY DEFINER` with a fixed `search_path`, and they validate lengths, categories, email format, duplicate titles (normalized and uniquely indexed), and rate limits on requests and comments.
- New category names become a URL-safe `key` (with a numeric suffix on collision) and are matched by label, so the same name reuses the same category.
- The Worker forwards only `zone2.*` / `__Secure-zone2.*` / `__Host-zone2.*` cookies to `zone2.fyi`, never exposes emails, and ignores any name or account id sent by the browser when signed in.
- Contact emails, voter/client identifiers, and zone2 account ids are stored for abuse handling but are never returned by the board RPC.
- Public responses omit emails, voter ids, client hashes, and account ids. The anon key is safe to ship to the browser because it can only execute the four RPCs.

## Deploy on Cloudflare

The live site uses two Cloudflare resources in the `mathclass:netowrk` account:

1. **Cloudflare Pages project `forum-zone2-fyi`** — connected to this GitHub repo, builds `main` with `npm run pages:build`, and publishes `dist/` (with `_headers` from `public/`). Pages serves `index.html` for unmatched paths, so client-side URLs work on refresh. The Pages Function in `functions/api/[[path]].ts` runs the same handler as `worker/index.ts` for `/api/*`, so the site and API are served from `https://forum-zone2-fyi.pages.dev` and redeploy on pushes to `main`.
2. **Cloudflare Worker `forum-zone2-fyi`** — runs the small edge proxy in `worker/proxy.js`, forwarding requests on the custom domain `forum.zone2.fyi` to the Pages deployment. The custom domain is attached to this Worker, so the app and API share one origin. To deploy the proxy from source, use `npx wrangler deploy -c wrangler.proxy.jsonc` (or paste `worker/proxy.js` in the Worker editor).

Required Pages production environment variables (Settings → Environment variables, or Deployment configs):

| Name | Type | Value |
| --- | --- | --- |
| `SUPABASE_URL` | plain text | `https://<project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | secret | Supabase anon key |

Local `wrangler dev` and the single-Worker alternative below read the same names from `.dev.vars` (plus optional `PAGES_ORIGIN` and `ZONE2_ORIGIN` overrides; `ZONE2_ORIGIN` defaults to `https://zone2.fyi`). No extra Cloudflare variables are needed for the shared zone2.fyi login check.

### Single-Worker alternative

`wrangler.jsonc` also builds the frontend into the Worker itself (`npm run build`). To run everything in one Worker instead of Pages + proxy:

```bash
npx wrangler login
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npm run deploy
```

Then attach `forum.zone2.fyi` as a custom domain for the `forum-zone2-fyi` Worker in the Cloudflare dashboard. When the `ASSETS` binding is present, the Worker serves the built frontend directly and does not proxy to Pages.
