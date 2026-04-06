# Personal blog

Next.js app for Markdown notes with **public / private** posts, **email + password** auth, and **Postgres full-text search** (title + body). Matches the design in `docs/superpowers/specs/2026-04-06-personal-blog-design.md`.

## Requirements

- **Node.js ≥ 18.17** (Next.js 14 requirement; Prisma 5 works on 18.12+ but `next build` enforces 18.17+)
- PostgreSQL (e.g. [Neon](https://neon.tech))

## Setup

1. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

   Set `DATABASE_URL`, `NEXTAUTH_SECRET` (e.g. `openssl rand -base64 32`), and `NEXTAUTH_URL` (production URL on Vercel).

   **Local Postgres without TLS:** if you see “server does not support TLS”, remove `sslmode=require` from `DATABASE_URL` or append `?sslmode=disable` (see `.env.example`).

2. Install and migrate:

   ```bash
   npm install
   npx prisma migrate deploy
   ```

3. Run dev server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000), go to **Register**, and create the **first** account (registration closes after that).

## Scripts

| Command            | Description                |
| ------------------ | -------------------------- |
| `npm run dev`      | Development server         |
| `npm run build`    | Production build           |
| `npm run start`    | Start production server    |
| `npm run lint`     | ESLint                     |
| `npm test`         | Vitest (password + slug)   |
| `npm run db:studio`| Prisma Studio              |

## Deploy (Vercel + Neon)

1. Create a Neon database; paste `DATABASE_URL` into Vercel project env.
2. Add `NEXTAUTH_SECRET` and `NEXTAUTH_URL` (your production domain).
3. Build command: `prisma generate && next build` (already in `npm run build`).
4. Run migrations against production: `npx prisma migrate deploy` (local CI or Vercel post-deploy step).

## Stack

Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma 5, PostgreSQL (`tsvector` + GIN for search), NextAuth (credentials), bcrypt, `react-markdown` + GFM (code blocks are plain `<pre>`; Shiki-style async highlighters are incompatible with `react-markdown`’s sync pipeline).
