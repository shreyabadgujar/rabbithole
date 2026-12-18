<div align="center">

# 🐇 rabbithole

Turn a browser research spiral into cited briefs, semantic search and a knowledge graph.

[![Live demo](https://img.shields.io/badge/Live_demo-Vercel-black)](https://rabbithole-five-ivory.vercel.app)
[![Download extension](https://img.shields.io/badge/Download_extension-v1.0.0-4285F4)](https://github.com/shreyabadgujar/rabbithole/releases/latest)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![Postgres](https://img.shields.io/badge/Postgres-pgvector-336791)](https://github.com/pgvector/pgvector)

[Live demo](https://rabbithole-five-ivory.vercel.app) · [Get the extension](https://github.com/shreyabadgujar/rabbithole/releases/latest) · [Architecture](#architecture) · [Design decisions](#design-decisions) · [Run locally](#run-locally)

![18 open research tabs before a sweep](docs/screenshots/01-before.png)

</div>

You open a few docs at 2 AM, follow three links, and end up with 18 tabs you can't close because you might lose the thread. rabbithole captures those tabs, closes them, and turns them into a cited brief you can search later by meaning. This is v1: a full pipeline from browser extension to queue, worker, vector database and dashboard, deployed on free-tier services.

## Highlights

- One-click sweep with undo. Capture and close tabs in one action. Pinned tabs and sensitive sites (banking, payments, sign-in pages, webmail) are unchecked by default, and Undo Last Sweep restores what you closed.
- Async AI pipeline. Ingest returns immediately. A BullMQ worker generates embeddings, clusters pages and writes briefs in the background, with job retries and recovery of unfinished spirals on startup.
- Cited briefs and answers. Brief bullets and Ask answers carry numbered `[n]` citations linked to source tabs.
- Semantic search. Queries are embedded and matched against pgvector (cosine distance, HNSW index).
- Warren graph. Clusters and pages as an interactive graph, with a side drawer for excerpts and optional cross-links.
- Portable output. Copy any brief as Markdown.

## Try it in 60 seconds

1. Download `rabbithole-extension.zip` from the [latest release](https://github.com/shreyabadgujar/rabbithole/releases/latest) and unzip it.
2. Open `chrome://extensions`, turn on Developer mode, click Load unpacked, and select the unzipped folder.
3. Open a few articles on one topic, click the rabbithole icon, and choose "Gather & Hop Into Burrow".
4. Open the [dashboard](https://rabbithole-five-ivory.vercel.app) and watch the brief appear.

> Note: the worker runs on a free tier, so the first synthesis after idle time can take up to about a minute.
>
> The live demo is a shared instance with no accounts. Anything swept into it is visible to anyone with the URL. Sweep public pages only, or [run your own copy](#run-locally).

## Demo

1. Gather. The extension lists your open tabs, leaves sensitive and pinned tabs unchecked, and captures the rest in one click.

![Extension popup](docs/screenshots/02-popup.png)

2. Synthesize. The Spirals Feed shows captured tabs with word counts immediately, while the worker builds the brief.

![Synthesis in progress](docs/screenshots/03-synthesizing.png)

3. Read. A TL;DR, bullets with numbered citations, and an estimated time saved.

![Spirals Feed](docs/screenshots/04-feed.png)

4. Ask. Semantic search across everything you've swept, answered with inline citations and a source list.

![Ask Your Rabbithole](docs/screenshots/05-ask.png)

5. Explore. Warren maps clusters and saved pages. Click a node to read its excerpt.

![Warren knowledge graph](docs/screenshots/06-warren.png)

## How it works

1. Gather: the extension extracts readable text from each tab with Mozilla Readability (falling back to body text), truncates it to 100,000 characters, and posts it to the ingest API.
2. Queue: the API validates the payload with Zod (up to 200 tabs per spiral), stores the spiral and tabs, and enqueues a `synthesize-spiral` job, so the request returns without waiting for AI work.
3. Embed: the worker builds one embedding per page from the title plus the first 1,500 characters of text, at 768 dimensions.
4. Cluster: pages are linked when their cosine similarity is at least 0.58, and each connected group becomes a cluster with a mean-vector centroid.
5. Brief: the LLM writes a cluster title, a TL;DR and bullets with citations. Citation numbers are filtered against the cluster's valid tabs.
6. Ask: the query is embedded, the top 6 pages by cosine similarity are retrieved, and the LLM answers from their text with inline `[n]` citations.
7. Explore: the dashboard renders clusters and pages as a graph with `@xyflow/react`.

## Architecture

```mermaid
flowchart LR
    EXT["Chrome Extension (MV3)<br/>Readability + Gather & Hop"] -->|POST /api/ingest| API["Next.js 15 API (Vercel)<br/>Zod Validation + BullMQ Producer"]
    API -->|Insert spirals & tabs| PG[("Neon PostgreSQL<br/>pgvector (768d)")]
    API -->|Enqueue synthesize-spiral| REDIS[("Upstash Redis<br/>BullMQ Queue")]
    REDIS -->|Consume job| WORKER["AI Worker (Render)<br/>Embeddings + Cosine Clustering + LLM Briefs"]
    WORKER -->|Write clusters & vectors| PG
    WEB["Next.js 15 Dashboard (Vercel)<br/>Spirals Feed · Ask · Warren"] -->|GET /api/spirals, /api/graph, POST /api/search| PG
```

## Tech stack

| Layer | Technology |
| :--- | :--- |
| Extension | Chrome Manifest V3, Mozilla Readability |
| Web and API | Next.js 15, Zod, Vercel |
| Database | Neon PostgreSQL, pgvector (768 dimensions, HNSW indexes), Drizzle ORM |
| Queue | BullMQ on Upstash Redis |
| Worker | Node.js BullMQ consumer, Render |
| Embeddings | Gemini `gemini-embedding-001` or OpenAI `text-embedding-3-small`, both requested at 768 dimensions |
| LLM | Gemini `gemini-3.5-flash-lite` or OpenAI `gpt-4o-mini` |
| Graph UI | `@xyflow/react` |
| Monorepo | Turborepo, npm workspaces |

## Design decisions

- pgvector instead of a separate vector database. Embeddings live in the same Postgres as spirals, clusters and tabs, so one transaction deletes a spiral and its vectors together, and similarity search needs no second service. `tabs.embedding` and `clusters.centroid_embedding` both have HNSW indexes with cosine operators.
- Queue and separate worker. Embedding and LLM calls are slow and rate-limited, so ingest stays fast and synthesis runs in the background. The worker limits itself to 4 jobs per 60 seconds with concurrency 1.
- Fixed 768 dimensions across providers. Gemini is requested with `outputDimensionality: 768` and OpenAI with `dimensions: 768`. Both code paths check the returned vector length and fail rather than truncate, so a provider switch can't silently corrupt the index.
- Pairwise connected-component clustering. Cosine similarities between all pages build an adjacency graph, and breadth-first search finds the components. The threshold is 0.58.
- One embedding per page, no chunking. Embedding input is the title plus the first 1,500 characters. This is cheap and predictable, but it only represents the start of long pages.
- Bounded prompts. Each tab's text is cut to a computed budget of 2,000 to 12,000 characters, targeting about 72,000 characters per cluster prompt.
- Provider chosen at startup. `AI_PROVIDER` and the available keys select Gemini or OpenAI. There is no mid-request failover; transient errors are retried instead.
- Grounded answers. Ask sends the LLM only the retrieved pages (title, domain, URL and the first 2,500 characters of text) and instructs it to answer from them with numbered citations.
- Minutes saved is an estimate. Per cluster: `max(1, round(totalWords / 220) - 1)`, where 220 words per minute approximates reading speed and one minute is subtracted for reading the brief. The dashboard total sums the estimates of all spirals.

## Challenges and what I learned

- Tuning cluster granularity. The first implementation matched pages greedily against cluster centroids at a 0.72 threshold. I replaced it with pairwise connected components, then lowered the threshold to 0.58 after test sessions produced nearly one cluster per tab. In my 15-tab test session on vector search and RAG, every page landed in a single cluster, which shows the trade-off: connected components link pages through any chain of similar neighbours, so a few bridging pages can merge distinct topics. Average-linkage or hierarchical clustering is the next thing I would try.
- Living with provider rate limits. Free-tier AI APIs throttle aggressively. AI calls retry rate-limit, quota and transient errors up to 5 times with exponential backoff plus jitter (or the provider's retry hint). The worker also spaces out requests: 350 ms between tab embeddings and 500 ms between cluster syntheses.
- Making failures recoverable. BullMQ retries each job 3 times with exponential backoff. On startup, the worker finds spirals stuck in `pending`, `synthesizing` or `failed`, clears the old job and requeues it, so a crashed or restarted free-tier worker doesn't leave spirals half-processed.
- Capturing safely. Auto-excluding banking, payment, brokerage, identity-provider and webmail hosts (and sign-in paths) keeps sensitive pages out of the pipeline by default. Excluded and pinned tabs stay selectable, so the user remains in control.

## Limitations

- Single-tenant, no accounts. Data is not scoped per user. Only `POST /api/ingest` checks `RABBITHOLE_API_KEY` (and only when it is set); the list, search, graph, delete and retry routes are open. Treat any deployed instance as public.
- Coarse clustering. Related but distinct topics, such as vector search and job queues, can merge into one cluster (see Challenges).
- No chunking. Each page is embedded from its title and first 1,500 characters, and Ask sees only the first 2,500 characters of each retrieved page.
- Ask has no minimum-similarity cutoff. It always returns the top 6 matches, including weak ones, and the `[n]` citations in an answer are not programmatically validated against the sources.
- Ask semantic search needs a Gemini key. With only an OpenAI key, the search route can fall back to lexical matching.
- Free-tier constraints. The worker can take up to about a minute to wake after idle time. Provider quotas aren't documented in this repo; the worker throttles itself (4 jobs per minute, 200 tabs per spiral) and retries on rate limits.
- No pagination. The Spirals Feed loads all spirals, clusters and tabs at once.
- No automated tests yet.
- Chrome only.

## Privacy and data

- Stored per page: URL, domain, title, favicon URL, excerpt, byline, site name, extracted text (up to 100,000 characters), word count and the embedding, plus generated clusters, briefs and centroids, in PostgreSQL.
- Sent to third parties: extracted page text goes to the configured AI provider (Gemini by default, or OpenAI) to generate embeddings and briefs. Search queries and the top retrieved passages are sent for answering. Check your provider's data-use terms, as free API tiers may differ from paid ones.
- Excluded by default: pinned tabs, localhost, webmail and calendar, identity and sign-in pages, and a list of banking, payment and brokerage sites (including subdomains). You can still select them manually, so review the list before you gather.
- Deleting data: Delete on a spiral removes its tabs (including embeddings), clusters (including centroids) and the spiral in one transaction. Clear All does this for every spiral.
- Undo: the extension keeps the URL and title of the last sweep locally so it can reopen the tabs.
- Shared demo: the hosted demo has no accounts, so don't sweep private pages into it.

## Run locally

Prerequisites: Node.js 20 or newer, npm 10 or newer, Docker, and a Gemini API key (or an OpenAI key).

```bash
git clone https://github.com/shreyabadgujar/rabbithole.git
cd rabbithole
cp .env.example .env        # then add GEMINI_API_KEY
docker compose up -d        # PostgreSQL 16 with pgvector, and Redis 7
docker compose ps           # check both services are healthy
npm install
npm run build
npm run db:migrate          # creates the vector extension and tables
npm run dev                 # starts the dashboard and the worker
```

Open http://localhost:3000. To use the extension against your local app, load it with Load unpacked, open its settings, and choose "Local (3000)".

### Environment variables

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string (defaults to the local Docker database) |
| `REDIS_URL` | Redis connection for the BullMQ queue (defaults to local Docker) |
| `RABBITHOLE_API_KEY` | Optional. If set, `POST /api/ingest` requires it as a Bearer token or `x-api-key` header. Set a strong random value in production |
| `NEXT_PUBLIC_APP_URL` | Base URL of the dashboard |
| `AI_PROVIDER` | `gemini` (default) or `openai` |
| `GEMINI_API_KEY`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_CHAT_MODEL` | Gemini configuration |
| `OPENAI_API_KEY`, `OPENAI_EMBEDDING_MODEL`, `OPENAI_CHAT_MODEL` | OpenAI configuration |

At least one AI key is required for synthesis. `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` and `REDIS_PORT` configure the local Docker containers.

## API

| Route | Purpose |
| :--- | :--- |
| `POST /api/ingest` | Receive a sweep, store tabs, enqueue synthesis (API key checked if configured) |
| `GET /api/spirals` | List spirals with clusters and tabs |
| `DELETE /api/spirals/:id` | Delete a spiral, its clusters and tabs |
| `POST /api/spirals/:id/retry` | Requeue a failed spiral |
| `POST /api/search` | Semantic search and cited answer |
| `GET /api/graph` | Nodes and edges for Warren |
| `GET /api/health` | Health check |

## Project structure

```
apps/
  extension/   Chrome MV3 extension: tab selection, Readability extraction, sweep, undo
  web/         Next.js dashboard and API routes
  worker/      BullMQ worker: embeddings, clustering, brief generation
packages/
  db/          Drizzle schema and migrations (pgvector)
  shared/      Zod schemas and shared constants
```

## Roadmap

- Authentication and per-user data scoping on every route
- Better clustering: average-linkage or hierarchical grouping, optionally with LLM-assisted merging
- Chunked embeddings for long pages
- Similarity cutoff and citation validation in Ask
- Pagination for the Spirals Feed
- Automated tests
- Firefox support
