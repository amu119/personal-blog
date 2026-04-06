# Personal knowledge blog — design spec

**Status:** Approved (user confirmation: overall OK, registration strategy **i**).  
**Date:** 2026-04-06

## 1. Goals

- Personal **Markdown** writing and reading for everyday knowledge capture.
- **Visibility per post:** `public` (anyone) or `private` (signed-in owner only).
- **Mobile-friendly** reading: responsive layout, readable typography, usable on phones.
- **Search:** title search required; **full-text** search over body strongly desired (Postgres `tsvector` + GIN as primary approach).
- **Auth:** email + password; passwords stored salted-hashed (e.g. bcrypt or argon2); session via **HttpOnly cookies**.
- **Low operational burden:** prefer managed hosting defaults (e.g. Vercel + Neon); single deployable app.

## 2. Non-goals (MVP)

- Comments, multi-author collaboration, complex roles.
- Password reset / forgot-password email flow (explicitly deferred unless added later).
- Native mobile apps.
- Guaranteed “write locally in Obsidian only” as the primary path (optional follow-up: export/import).

## 3. Architecture (recommended stack)

- **Framework:** Next.js (App Router), TypeScript.
- **Backend shape:** no separate backend repo — **Route Handlers** (`app/api/.../route.ts`) and/or **Server Actions** on the Next.js Node runtime.
- **Database:** PostgreSQL (e.g. Neon) with **Prisma** (or equivalent ORM).
- **Auth:** Auth.js (NextAuth) **Credentials** provider (email + password) + session cookies; private post bodies never served to anonymous users and not placed in public static caches.
- **Markdown:** render with `react-markdown` + `remark-gfm`; syntax highlighting via `rehype-pretty-code` with Shiki (or equivalent maintained stack).
- **Search:** Postgres full-text (`to_tsvector` / `plainto_tsquery` or `websearch_to_tsquery`) over **title + body**; optional ILIKE fallback for small datasets only if needed during development.

## 4. Registration strategy (chosen: **i**)

- **Allow registration only until the first user exists**, then **disable open registration** for all subsequent signups.
- Implementation detail (for plan phase): gate registration with a check such as `userCount === 0`; after first successful registration, registration endpoint returns 403 or UI hides register flow.
- Rationale: single-user personal blog on the public internet; avoids drive-by account spam.

## 5. Data model (conceptual)

- **User:** `id`, `email` (unique), `passwordHash`, `createdAt`, optional `updatedAt`.
- **Post:** `id`, `authorId` (FK → User), `title`, `slug` (**unique per author**, composite unique on `(authorId, slug)`), `body` (Markdown text), `visibility` (`public` | `private`), `createdAt`, `updatedAt`. MVP treats **saved post as published** (no draft state unless added later); optional `publishedAt` reserved for future drafts.

## 6. Core user flows

- **Visitor:** browse public posts, read public post by slug, use search (public hits only).
- **Owner (logged in):** CRUD posts, toggle visibility, search includes own private posts in results (server-enforced filter).
- **First visit setup:** register first account when `userCount === 0`; afterward only login.

## 7. Security notes

- HTTPS only in production.
- Rate-limit login attempts (implementation detail: middleware or upstream).
- Never leak private titles or excerpts in public APIs or search results for anonymous users.

## 8. Deployment default

- **Vercel** (or similar) for the Next.js app; **Neon** (or similar) for Postgres; secrets via environment variables.

## 9. Optional follow-ups (post-MVP)

- Password reset email.
- Draft posts vs published.
- Export posts as `.md` / simple import path.
- Move to self-hosted Postgres while keeping the same app shape.
