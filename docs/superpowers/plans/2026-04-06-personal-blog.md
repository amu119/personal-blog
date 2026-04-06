# Personal blog (Markdown, auth, search) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a single Next.js app with email/password auth, Postgres-backed Markdown posts (public/private), title+body search, and mobile-friendly reading—matching `docs/superpowers/specs/2026-04-06-personal-blog-design.md`.

**Architecture:** Next.js App Router handles UI and JSON APIs (`Route Handlers`). Prisma talks to PostgreSQL. Auth.js manages sessions (HttpOnly cookies). Private post bodies and search results are filtered on the server so anonymous users never see private content. Full-text search uses PostgreSQL `tsvector` (via raw SQL migration + Prisma `$queryRaw`).

**Tech Stack:** Next.js 15 (App Router), TypeScript, React 19, Tailwind CSS 4 (or 3 per scaffold), Prisma 6, PostgreSQL (Neon), Auth.js 5 (`next-auth`), bcrypt password hashing, `react-markdown` + `remark-gfm` + `rehype-pretty-code` + Shiki, Vitest for unit/integration tests on pure functions and route handlers where practical.

---

## File map (create unless noted)

| Path | Responsibility |
|------|------------------|
| `package.json` | Scripts: `dev`, `build`, `start`, `test`, `lint`, `db:*` |
| `next.config.ts` | Next config; enable if needed for MDX (not required) |
| `tsconfig.json` | Strict TS |
| `eslint.config.mjs` | Lint |
| `app/globals.css` | Tailwind base + typography tokens for mobile reading |
| `app/layout.tsx` | Root layout, fonts, `SessionProvider` |
| `app/providers.tsx` | Client `SessionProvider` wrapper |
| `app/page.tsx` | Home: latest public posts + search box (public) |
| `app/login/page.tsx` | Login form |
| `app/register/page.tsx` | Register form (only if no users yet; server decides) |
| `app/posts/page.tsx` | List: owner sees all; visitor sees public only |
| `app/posts/[slug]/page.tsx` | Read single post; 404 private for anonymous |
| `app/posts/new/page.tsx` | Create post (auth required) |
| `app/posts/[slug]/edit/page.tsx` | Edit post (auth required) |
| `app/api/auth/[...nextauth]/route.ts` | Auth.js handler |
| `app/api/register/route.ts` | `POST` create first user only; 403 if user exists |
| `app/api/posts/route.ts` | `GET` list (filtered), `POST` create |
| `app/api/posts/[id]/route.ts` | `GET` one, `PATCH` update, `DELETE` delete |
| `app/api/search/route.ts` | `GET ?q=` full-text search with visibility rules |
| `lib/prisma.ts` | Singleton Prisma client (dev HMR safe) |
| `lib/auth.config.ts` | Auth.js config (providers, callbacks, session shape) |
| `lib/auth.ts` | `auth()` helpers exporting `handlers`, `auth`, `signIn`, `signOut` |
| `lib/password.ts` | `hashPassword`, `verifyPassword` using bcrypt |
| `lib/slug.ts` | `slugify(title: string): string` |
| `lib/search.ts` | Build safe FTS query fragments for `$queryRaw` |
| `components/markdown-content.tsx` | Client or server wrapper for `react-markdown` |
| `components/post-form.tsx` | Title, slug, body, visibility |
| `middleware.ts` | Optional: redirect unauthenticated away from `/posts/new`, `/posts/*/edit` |
| `prisma/schema.prisma` | `User`, `Post`, `PostVisibility` enum |
| `prisma/migrations/*/migration.sql` | Includes `tsvector` generated column + GIN index |
| `vitest.config.ts` | Vitest for TS |
| `tests/slug.test.ts` | Unit tests for slugify |
| `tests/password.test.ts` | Round-trip hash/verify |
| `tests/search-sql.test.ts` | Optional: test query builder strings |

---

### Task 1: Scaffold Next.js + tooling

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `.env.example`

- [ ] **Step 1: Create project** (if not already present)

If `package.json` is missing, run from the repo root:

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --import-alias "@/*" --turbopack
```

If the repo already has `package.json` (partial scaffold), skip this step. If the directory is non-empty and the CLI refuses `.`, create in a sibling folder and move generated files in, preserving `docs/`.
Expected: `package.json` with `next`, `react`, `react-dom`.

- [ ] **Step 2: Add dev dependencies**

Run:

```bash
npm install prisma @prisma/client bcrypt next-auth@beta @auth/prisma-adapter
npm install -D prisma vitest @types/bcrypt @vitejs/plugin-react jsdom @testing-library/react
```

Note: Auth.js v5 uses `next-auth@beta` package name on npm as of common setups; pin versions in `package.json` after install. Expected: `node_modules` populated.

- [ ] **Step 3: Add runtime markdown deps**

Run:

```bash
npm install react-markdown remark-gfm rehype-pretty-code shiki
```

- [ ] **Step 4: `.env.example`**

Create `.env.example`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
AUTH_SECRET="generate-with-openssl-rand-base64-32"
AUTH_URL="http://localhost:3000"
```

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "chore: scaffold Next.js app with lint and env template"
```

---

### Task 2: Prisma schema and client

**Files:**
- Create: `prisma/schema.prisma`, `lib/prisma.ts`
- Modify: `package.json` scripts (add `"db:generate": "prisma generate"`, `"db:migrate": "prisma migrate dev"`)

- [ ] **Step 1: Write `prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum PostVisibility {
  public
  private
}

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  posts        Post[]
}

model Post {
  id          String         @id @default(cuid())
  authorId    String
  author      User           @relation(fields: [authorId], references: [id], onDelete: Cascade)
  title       String
  slug        String
  body        String
  visibility  PostVisibility
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt

  @@unique([authorId, slug])
  @@index([visibility])
}
```

- [ ] **Step 2: Write `lib/prisma.ts`**

```typescript
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 3: Generate client**

Run:

```bash
npx prisma generate
```

Expected: Prisma Client generated without errors.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma lib/prisma.ts package.json
git commit -m "feat(db): add Prisma schema and client singleton"
```

---

### Task 3: Migration with full-text search column

**Files:**
- Create: `prisma/migrations/<timestamp>_init/migration.sql` (via Prisma) + manual edit

- [ ] **Step 1: Create baseline migration**

Run:

```bash
npx prisma migrate dev --name init
```

Expected: migration folder under `prisma/migrations`.

- [ ] **Step 2: Edit latest `migration.sql`** — append after `CREATE TABLE` statements (adjust quoted identifiers to match Prisma output):

```sql
ALTER TABLE "Post" ADD COLUMN "searchVector" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce("title", '') || ' ' || coalesce("body", ''))
  ) STORED;

CREATE INDEX "Post_searchVector_idx" ON "Post" USING GIN ("searchVector");
```

If Prisma already created `Post`, this extends it. If migrate dev fails, use `prisma migrate reset` in dev only.

- [ ] **Step 3: Apply**

Run:

```bash
npx prisma migrate dev
```

Expected: DB applies cleanly.

- [ ] **Step 4: Commit**

```bash
git add prisma/migrations
git commit -m "feat(db): add Postgres tsvector for full-text search"
```

---

### Task 4: Password helpers + unit tests (TDD)

**Files:**
- Create: `lib/password.ts`, `tests/password.test.ts`, `vitest.config.ts`

- [ ] **Step 1: Write failing test `tests/password.test.ts`**

```typescript
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password", () => {
  it("verifies a hash round-trip", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong", hash)).resolves.toBe(false);
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

Run:

```bash
npx vitest run tests/password.test.ts
```

Expected: error importing `hashPassword` (not defined).

- [ ] **Step 3: Implement `lib/password.ts`**

```typescript
import bcrypt from "bcrypt";

const ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```

- [ ] **Step 4: Run test — expect PASS**

Run:

```bash
npx vitest run tests/password.test.ts
```

Expected: 1 test passed.

- [ ] **Step 5: Commit**

```bash
git add lib/password.ts tests/password.test.ts vitest.config.ts package.json
git commit -m "feat(auth): add bcrypt password helpers with tests"
```

Add to `package.json`:

```json
"scripts": {
  "test": "vitest run"
}
```

---

### Task 5: Slug helper + tests

**Files:**
- Create: `lib/slug.ts`, `tests/slug.test.ts`

- [ ] **Step 1: Failing test**

```typescript
import { describe, it, expect } from "vitest";
import { slugify } from "@/lib/slug";

describe("slugify", () => {
  it("normalizes unicode and trims", () => {
    expect(slugify("  Hello 世界  ")).toMatch(/^hello/);
  });
});
```

- [ ] **Step 2: Run vitest — FAIL**

Run:

```bash
npx vitest run tests/slug.test.ts
```

- [ ] **Step 3: Implement `lib/slug.ts`**

```typescript
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "post";
}
```

- [ ] **Step 4: PASS**

Run:

```bash
npx vitest run tests/slug.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add lib/slug.ts tests/slug.test.ts
git commit -m "feat: add slugify helper with tests"
```

---

### Task 6: Auth.js credentials + register gate

**Files:**
- Create: `lib/auth.config.ts`, `lib/auth.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/api/register/route.ts`

- [ ] **Step 1: `lib/auth.config.ts`** — Credentials provider; session contains `user.id` and `user.email`.

```typescript
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";

export const authConfig = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        const ok = await verifyPassword(password, user.passwordHash);
        if (!ok) return null;

        return { id: user.id, email: user.email };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.email = token.email as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
```

Extend default session type in `types/next-auth.d.ts`:

```typescript
import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
    };
  }
}
```

- [ ] **Step 2: `lib/auth.ts`**

```typescript
import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
```

- [ ] **Step 3: `app/api/auth/[...nextauth]/route.ts`**

```typescript
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
```

- [ ] **Step 4: `app/api/register/route.ts`** — first user only.

```typescript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

export async function POST(req: Request) {
  const count = await prisma.user.count();
  if (count > 0) {
    return NextResponse.json({ error: "Registration closed" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password || password.length < 8) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: { email, passwordHash },
  });

  return NextResponse.json({ id: user.id, email: user.email }, { status: 201 });
}
```

- [ ] **Step 5: Set `AUTH_SECRET` in `.env`** and run `npm run dev`; manually hit `POST /api/register` with JSON once; second call returns 403. Document in README.

- [ ] **Step 6: Commit**

```bash
git add lib/auth.config.ts lib/auth.ts app/api/auth app/api/register types/next-auth.d.ts
git commit -m "feat(auth): add Auth.js credentials and first-user registration"
```

---

### Task 7: Posts API (CRUD) with authorization

**Files:**
- Create: `app/api/posts/route.ts`, `app/api/posts/[id]/route.ts`

- [ ] **Step 1: `GET` / `POST` `app/api/posts/route.ts`**

Behavior:
- `GET`: If no session → only `visibility=public`. If session → all posts for that `authorId` (single-user MVP: any post belongs to owner once logged in; still filter `authorId === session.user.id`).
- `POST`: Requires session; body `{ title, body, visibility, slug? }`; default slug from `slugify(title)`; enforce `@@unique([authorId, slug])`.

```typescript
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import { PostVisibility } from "@prisma/client";

export async function GET() {
  const session = await auth();
  const where = session?.user?.id
    ? { authorId: session.user.id }
    : { visibility: PostVisibility.public };

  const posts = await prisma.post.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      visibility: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(posts);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const text = typeof body?.body === "string" ? body.body : "";
  const visibility =
    body?.visibility === "private" ? PostVisibility.private : PostVisibility.public;
  const slugInput = typeof body?.slug === "string" ? body.slug : "";
  const slug = slugify(slugInput || title);

  if (!title || !slug) {
    return NextResponse.json({ error: "Invalid title" }, { status: 400 });
  }

  try {
    const post = await prisma.post.create({
      data: {
        authorId: session.user.id,
        title,
        body: text,
        visibility,
        slug,
      },
    });
    return NextResponse.json(post, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: "Could not create post" }, { status: 400 });
  }
}
```

- [ ] **Step 2: `app/api/posts/[id]/route.ts`**

`GET`: if public, anyone; if private, only author.  
`PATCH` / `DELETE`: author only.

Implement with `auth()` + `prisma.post.findFirst` / `update` / `delete`.

- [ ] **Step 3: Manual test with curl or Thunder Client** — create user, sign in (use Auth.js signIn from UI next task), create post, list.

- [ ] **Step 4: Commit**

```bash
git add app/api/posts
git commit -m "feat(api): add posts CRUD with visibility rules"
```

---

### Task 8: Search API

**Files:**
- Create: `app/api/search/route.ts`

- [ ] **Step 1: Implement search using `plainto_tsquery` + `@@` on `searchVector`**

Query params: `q` (string). Session determines filter.

```typescript
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PostVisibility } from "@prisma/client";
import { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json([]);
  }

  const session = await auth();

  const visibilitySql = session?.user?.id
    ? Prisma.sql`TRUE`
    : Prisma.sql`p.visibility = ${PostVisibility.public}::"PostVisibility"`;

  const rows = await prisma.$queryRaw<
    { id: string; title: string; slug: string; visibility: PostVisibility; rank: number }[]
  >(Prisma.sql`
    SELECT p.id, p.title, p.slug, p.visibility,
           ts_rank(p."searchVector", plainto_tsquery('simple', ${q})) AS rank
    FROM "Post" p
    WHERE ${visibilitySql}
      AND p."searchVector" @@ plainto_tsquery('simple', ${q})
    ORDER BY rank DESC, p."updatedAt" DESC
    LIMIT 50
  `);

  return NextResponse.json(rows);
}
```

Adjust enum cast syntax if Prisma raw complains—use string compare `visibility = 'public'` as fallback.

- [ ] **Step 2: Verify** with seeded posts containing unique words.

- [ ] **Step 3: Commit**

```bash
git add app/api/search/route.ts
git commit -m "feat(api): add full-text search endpoint"
```

---

### Task 9: UI — auth pages and session provider

**Files:**
- Create: `app/providers.tsx`, modify `app/layout.tsx`, `app/login/page.tsx`, `app/register/page.tsx`

- [ ] **Step 1: `app/providers.tsx`**

```tsx
"use client";

import { SessionProvider } from "next-auth/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
```

- [ ] **Step 2: Wrap children in `app/layout.tsx` with `<Providers>`**

- [ ] **Step 3: Login page** — form posts to `signIn("credentials", { email, password, callbackUrl: "/posts" })`.

- [ ] **Step 4: Register page** — `fetch("/api/register", { method: "POST", body: JSON.stringify({ email, password }) })`; on success redirect to login or auto sign-in.

- [ ] **Step 5: Commit**

```bash
git add app/providers.tsx app/layout.tsx app/login app/register
git commit -m "feat(ui): add login and register pages"
```

---

### Task 10: UI — posts list, read, create, edit

**Files:**
- Create: `components/post-form.tsx`, `app/posts/page.tsx`, `app/posts/[slug]/page.tsx`, `app/posts/new/page.tsx`, `app/posts/[slug]/edit/page.tsx`

- [ ] **Step 1:** `app/posts/page.tsx` fetches `GET /api/posts` (use server component `fetch` with cache `no-store` or client `useEffect`).

- [ ] **Step 2:** `app/posts/[slug]/page.tsx` — server component: load post by slug for current user or public; use `auth()` + `prisma.post.findFirst({ where: { slug, OR: [...] } })`.

- [ ] **Step 3:** `PostForm` for create/edit calling `POST /api/posts` or `PATCH /api/posts/:id`.

- [ ] **Step 4:** `middleware.ts` — protect `/posts/new` and `/posts/*/edit` (matcher).

```typescript
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  if (!req.auth && (req.nextUrl.pathname === "/posts/new" || req.nextUrl.pathname.endsWith("/edit"))) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/posts/new", "/posts/:slug/edit"],
};
```

- [ ] **Step 5: Commit**

```bash
git add app/posts components/post-form.tsx middleware.ts
git commit -m "feat(ui): post list, detail, editor, and route protection"
```

---

### Task 11: Markdown rendering

**Files:**
- Create: `components/markdown-content.tsx`

- [ ] **Step 1:** Server component using `react-markdown`, `remark-gfm`, `rehype-pretty-code` with Shiki theme `github-light` / dark mode optional later.

- [ ] **Step 2:** Style prose with `@tailwindcss/typography` if added (`npm install @tailwindcss/typography` + plugin).

- [ ] **Step 3: Commit**

```bash
git add components/markdown-content.tsx package.json tailwind.config.*
git commit -m "feat(ui): render Markdown with GFM and code highlighting"
```

---

### Task 12: Home search + polish

**Files:**
- Modify: `app/page.tsx`

- [ ] **Step 1:** Public search input → `GET /api/search?q=`; render result list links to `/posts/[slug]`.

- [ ] **Step 2:** Responsive spacing (`max-w-prose`, padding) for mobile reading on post page.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "feat(ui): home search and mobile-friendly layout"
```

---

### Task 13: Login rate limiting (minimal)

**Files:**
- Modify: `app/api/auth/[...nextauth]/route.ts` or add `lib/rate-limit.ts`

- [ ] **Step 1:** In-memory `Map` keyed by client IP from `x-forwarded-for` or `req.headers.get("x-real-ip")` with 10 attempts / 15 minutes; on exceed return 429. Document that serverless multi-instance needs Redis (Upstash) later.

- [ ] **Step 2: Commit**

```bash
git add lib/rate-limit.ts
git commit -m "feat(auth): add basic in-memory login rate limit"
```

---

### Task 14: README and deploy notes

**Files:**
- Create: `README.md`

- [ ] **Step 1:** Document env vars, Neon setup, Vercel deploy, `prisma migrate deploy`, first user registration flow.

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add setup and deployment instructions"
```

---

## Self-review (plan vs spec)

| Spec section | Covered by tasks |
|--------------|------------------|
| Goals (MD, visibility, mobile, search, auth, low ops) | Tasks 1–12 |
| Non-goals (no reset email, etc.) | Not implemented; README states |
| Architecture (Next, Route Handlers, Prisma, Auth.js, FTS) | Tasks 1–8 |
| Registration i (first user only) | Task 6 |
| Data model | Task 2 |
| User flows (visitor vs owner) | Tasks 7–8, 10–12 |
| Security (HTTPS prod, rate limit, no private leak) | Tasks 6–8, 13; private filtering in queries |
| Deployment | Task 14 |

**Placeholder scan:** No `TBD`/`TODO` left in plan steps; concrete files and code blocks provided.

**Type consistency:** `session.user.id` used throughout; `PostVisibility` enum matches Prisma.

---

## Plan complete

Plan saved to `docs/superpowers/plans/2026-04-06-personal-blog.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — Dispatch a fresh subagent per task, review between tasks, fast iteration. **REQUIRED SUB-SKILL:** `superpowers:subagent-driven-development`.

2. **Inline Execution** — Execute tasks in this session using `superpowers:executing-plans`, batch execution with checkpoints.

**Which approach do you want?**
