
<div align="center">

# 🐇 rabbithole

Turn a browser research spiral into cited briefs, semantic search and a knowledge graph.

[![Live demo](https://img.shields.io/badge/Live_demo-Vercel-black)](https://rabbithole-five-ivory.vercel.app)
[![Download extension](https://img.shields.io/badge/Download_extension-v1.0.0-4285F4)](https://github.com/shreyabadgujar/rabbithole/releases/latest)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![Postgres](https://img.shields.io/badge/Postgres-pgvector-336791)](https://github.com/pgvector/pgvector)

![18 open research tabs before a sweep](docs/screenshots/01-before.png)

</div>

It's 2 AM, you have 18 tabs open, and you can't close them because you might lose the thread. rabbithole captures those tabs, closes them, and turns them into a cited brief you can search later by meaning.

## See it work

| 1. Gather | 2. Read |
| :---: | :---: |
| ![Extension popup](docs/screenshots/02-popup.png) | ![Spirals Feed](docs/screenshots/04-feed.png) |
| Pick tabs (sensitive ones start unchecked), one click captures and closes them. | A background worker writes a TL;DR and bullets with numbered citations. |

| 3. Ask | 4. Explore |
| :---: | :---: |
| ![Ask Your Rabbithole](docs/screenshots/05-ask.png) | ![Warren knowledge graph](docs/screenshots/06-warren.png) |
| Semantic search across everything you've swept, with inline citations. | Warren maps clusters and pages as an interactive graph. |

## Try it in 60 seconds

1. Download `rabbithole-extension.zip` from the [latest release](https://github.com/shreyabadgujar/rabbithole/releases/latest) and unzip it.
2. Open `chrome://extensions`, turn on Developer mode, click Load unpacked, and select the folder.
3. Open a few articles on one topic, click the rabbithole icon, and choose "Gather & Hop Into Burrow".
4. Open the [dashboard](https://rabbithole-five-ivory.vercel.app) and watch the brief appear.

> The worker runs on a free tier, so the first synthesis after idle time can take up to about a minute. The live demo is a shared instance with no accounts: sweep public pages only, or [run your own copy](#run-locally).

## How it works

```mermaid
flowchart LR
    EXT["Chrome Extension (MV3)<br/>Readability + Gather & Hop"] -->|POST /api/ingest| API["Next.js 15 API (Vercel)<br/>Zod Validation + BullMQ Producer"]
    API -->|Insert spirals & tabs| PG[("Neon PostgreSQL<br/>pgvector (768d)")]
    API -->|Enqueue synthesize-spiral| REDIS[("Upstash Redis<br/>BullMQ Queue")]
    REDIS -->|Consume job| WORKER["AI Worker (Render)<br/>Embeddings + Cosine Clustering + LLM Briefs"]
    WORKER -->|Write clusters & vectors| PG
    WEB["Next.js 15 Dashboard (Vercel)<br/>Spirals Feed · Ask · Warren"] -->|GET /api/spirals, /api/graph, POST /api/search| PG
```

Ingest returns immediately. A BullMQ worker embeds each page, groups similar pages by cosine similarity, and writes cited briefs in the background.

## Engineering notes

- **pgvector, not a separate vector DB.** Vectors live next to the relational data, so one transaction deletes a spiral and its embeddings, and search needs no second service.
- **Queue plus worker.** Embedding and LLM calls are slow and rate-limited. Jobs retry 3 times, AI calls back off with jitter, and on startup the worker requeues spirals stuck in `pending`, `synthesizing` or `failed`.
- **Clustering by connected components** over pairwise cosine similarity (threshold 0.58). I started with greedy centroid matching at 0.72, then changed approach after seeing nearly one cluster per tab. The trade-off now is the opposite: chains of similar pages can merge distinct topics, so hierarchical clustering is next.
- **Providers are swappable.** Gemini or OpenAI, both pinned to 768-dimension embeddings with a length check, so a switch can't silently corrupt the index.
- **Safe capture by default.** Banking, payment, sign-in, webmail and pinned tabs start unchecked.

## Known limitations (v1)

- No accounts. Data isn't scoped per user, and only ingest can require an API key, so treat any deployed instance as public.
- One embedding per page from its title and first 1,500 characters; no chunking.
- Ask always returns its top 6 matches with no similarity cutoff, and its citations aren't validated.
- No pagination or automated tests yet. Chrome only.

Full details are in [docs/DESIGN.md](docs/DESIGN.md).

## Run locally

Requires Node.js 20+, npm 10+, Docker and a Gemini (or OpenAI) API key.

```bash
git clone https://github.com/shreyabadgujar/rabbithole.git
cd rabbithole
cp .env.example .env        # then add GEMINI_API_KEY
docker compose up -d        # PostgreSQL 16 with pgvector, and Redis 7
npm install
npm run build
npm run db:migrate
npm run dev                 # dashboard and worker
```

Open http://localhost:3000. To point the extension at it, open the extension settings and choose "Local (3000)". Environment variables are listed in [.env.example](.env.example) and [docs/DESIGN.md](docs/DESIGN.md).

## Stack

Chrome MV3 · Next.js 15 · Zod · Neon PostgreSQL + pgvector · Drizzle · BullMQ on Upstash Redis · Node.js worker on Render · Gemini or OpenAI · `@xyflow/react` · Turborepo

## Roadmap

Authentication and per-user scoping · hierarchical clustering · chunked embeddings · similarity cutoff and citation checks in Ask · pagination · tests · Firefox
