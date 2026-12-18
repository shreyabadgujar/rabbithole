# 🐇 rabbithole

**Stop losing your best late-night research to 47 open tabs.**

`rabbithole` sweeps your chaotic browser spirals into **structured AI research briefs**, a **semantic search engine**, and an **interactive knowledge graph**—all wrapped in a cozy **Ghibli Cedar & Meadow** aesthetic.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://rabbithole-five-ivory.vercel.app)
[![Download Extension](https://img.shields.io/badge/Chrome_Extension-Download_v1.0.0-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/shreyabadgujar/rabbithole/releases/latest)
[![Cost](https://img.shields.io/badge/Cloud_Stack-$0%2Fmonth-2E8B57?style=for-the-badge)](#cloud-architecture-0-tier)

---

## ✨ What Does It Actually Do? (In 10 Seconds)

You know that moment at 2 AM when you have 30 tabs open across React docs, a Reddit thread, three blog posts, and a YouTube video—and you're terrified to close them because you *might* need them later?

1. **Click the `rabbithole` Chrome Extension** and hit **Sweep Spiral**.
2. Your tabs are **cleanly closed** and sent to the cloud (so your laptop stops begging for mercy).
3. In the background, an AI worker reads every page, **clusters related ideas**, generates a **structured research brief**, and plots them on your **Warren (interactive knowledge graph)**.
4. Weeks later, open **Ask Your Rabbithole** and search by *meaning*—not exact keywords—across everything you've ever read.

---

## ⚔️ Why `rabbithole` vs. Chrome / Brave Tab Grouping & Contexting?

Built-in browser features help you *organize* open tabs. `rabbithole` actually **reads, synthesizes, connects, and remembers** them for you.

| Feature | Chrome / Brave Tab Groups & Contexting | 🐇 `rabbithole` |
| :--- | :--- | :--- |
| **Core Purpose** | Keeps open tabs visually grouped or summarized one page at a time | Turns *multi-tab research spirals* into permanent, connected knowledge |
| **When You Close Tabs** | Context is gone (or buried in flat bookmarks/history) | Safely stored, indexed, and summarized in a **PostgreSQL (`pgvector`)** database |
| **Cross-Tab Synthesis** | Rarely connects ideas across separate sessions | **Cosine similarity clustering** + **LLM briefs** merge related tabs automatically |
| **Search** | Exact title/URL keyword matching | **Semantic vector search** (*"that article about vector DBs"* actually works) |
| **Visual Exploration** | Flat folders or vertical lists | Interactive **Warren Knowledge Graph** (`@xyflow/react`) |
| **Aesthetic** | Generic browser UI | Custom **Ghibli Cedar & Meadow** theme with carved wood textures, vellum cards & bunny mascots |

---

## 🚀 Try It Right Now (No Coding Required!)

Anyone can use the live app in under 60 seconds:

1. **Download the Extension:** Grab `rabbithole-extension.zip` from the [**Latest GitHub Release**](https://github.com/shreyabadgujar/rabbithole/releases/latest).
2. **Unzip it** on your computer.
3. **Load it into Chrome:**
   - Go to `chrome://extensions`
   - Turn on **Developer mode** (top right)
   - Click **Load unpacked** and select the unzipped folder
4. **Sweep & Explore:** Open a few articles, click the `rabbithole` bunny icon, hit **Sweep Spiral**, and watch your research come alive at [**rabbithole-five-ivory.vercel.app**](https://rabbithole-five-ivory.vercel.app)!

---

## 🏗️ Cloud Architecture ($0 Tier)

Built as a production **Turborepo monorepo** where every service runs on free-tier cloud infrastructure:

```mermaid
flowchart LR
    EXT["Chrome Extension (MV3)<br/>Readability + Sweep Spiral"] -->|POST /api/ingest| API["Next.js 15 API (Vercel)<br/>Zod Validation + BullMQ Producer"]
    API -->|Insert spirals & tabs| PG[("Neon PostgreSQL<br/>pgvector (768d)")]
    API -->|Enqueue synthesize-spiral| REDIS[("Upstash Redis<br/>BullMQ Queue")]
    REDIS -->|Consume job| WORKER["AI Worker (Render)<br/>Embeddings + Cosine Clustering + LLM Briefs"]
    WORKER -->|Write clusters & vectors| PG
    WEB["Next.js 15 Dashboard (Vercel)<br/>Spirals Feed · Ask · Warren"] -->|GET /api/spirals, /api/graph, POST /api/search| PG
```
