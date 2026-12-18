# rabbithole (`rabbithole-ai`)

> Turn messy late-night browser spirals into structured, searchable research briefs and an interactive knowledge graph.

`rabbithole` is a full-stack AI Tab Hoarder & Knowledge Synthesizer consisting of a **Manifest V3 Chrome Extension**, a **Next.js 15 Web Dashboard**, and an asynchronous **BullMQ + Redis + PostgreSQL (`pgvector`)** processing pipeline.

---

## Architecture

```mermaid
flowchart LR
    EXT["Chrome Extension (MV3)<br/>Readability + Sweep Spiral"] -->|POST /api/ingest| API["Next.js 15 API<br/>Zod Validation + BullMQ Producer"]
    API -->|Insert spirals & tabs| PG[("PostgreSQL 16<br/>pgvector (768d)")]
    API -->|Enqueue synthesize-spiral| REDIS[("Redis 7<br/>BullMQ Queue")]
    REDIS -->|Consume job| WORKER["Node.js AI Worker<br/>Embeddings + Cosine Clustering + LLM Briefs"]
    WORKER -->|Read tabs & write clusters/vectors| PG
    WEB["Next.js 15 Dashboard<br/>Spirals Feed · Ask · Warren"] -->|GET /api/spirals, /api/graph, POST /api/search| PG
```

---

## Monorepo Structure

```text
rabbithole/
├── apps/
│   ├── extension/     # Manifest V3 Chrome Extension (React + Vite + @crxjs/vite-plugin + Tailwind)
│   ├── web/           # Next.js 15 App Router + Tailwind CSS + @xyflow/react
│   └── worker/        # BullMQ background worker for embeddings, clustering & research briefs
├── packages/
│   ├── db/            # Drizzle ORM + PostgreSQL + pgvector schema & migrations
│   └── shared/        # Shared TypeScript types, Zod schemas, queue contracts & constants
├── docker/
│   └── postgres/      # Init SQL enabling pgvector extension
├── docker-compose.yml # pgvector/pgvector:pg16 + redis:7-alpine
├── turbo.json         # Turborepo task pipeline
└── .env.example       # Environment variable template
```

---

## Local Setup

### 1. Prerequisites
- Node.js `>= 20` & npm `>= 10`
- Docker & Docker Compose
- Google Chrome (for loading the unpacked MV3 extension)

### 2. Configure Environment & Start Infrastructure

```bash
cp .env.example .env
docker compose up -d
```

Wait for `rabbithole-postgres` and `rabbithole-redis` healthchecks to pass:

```bash
docker compose ps
```

### 3. Install Dependencies & Apply Database Migrations

```bash
npm install
npm run build
npm run db:migrate
```

### 4. Run the Web Dashboard & Worker

```bash
npm run dev
```

- Web dashboard: `http://localhost:3000`
- Spirals Feed: `http://localhost:3000/`
- Ask Your Rabbithole: `http://localhost:3000/ask`
- Warren (Knowledge Graph): `http://localhost:3000/warren`

### 5. Load the Chrome Extension

1. Build the extension (`npm --workspace=@rabbithole/extension run build`).
2. Open `chrome://extensions` in Google Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select `apps/extension/dist`.
4. Open a few HTTP/HTTPS tabs, click the `rabbithole` icon, and hit **Sweep Spiral**.

---

## Verification Commands

```bash
npm run typecheck
npm run build
npm run lint
```
