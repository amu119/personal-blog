import Link from "next/link";
import { Suspense } from "react";
import { PostVisibility } from "@prisma/client";
import { HomeSearch } from "@/components/home-search";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function Home() {
  const posts = await prisma.post.findMany({
    where: { visibility: PostVisibility.public },
    orderBy: { updatedAt: "desc" },
    take: 15,
    select: { id: true, title: true, slug: true, updatedAt: true },
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-semibold tracking-tight">Notes</h1>
      <p className="mb-8 text-neutral-600 dark:text-neutral-400">
        Personal knowledge log. Public posts appear below; sign in to write and keep private
        notes.
      </p>
      <Suspense fallback={<p className="mb-10 text-sm text-neutral-500">Loading search…</p>}>
        <HomeSearch />
      </Suspense>
      <h2 className="mb-3 text-lg font-medium">Recent public posts</h2>
      <ul className="space-y-4">
        {posts.map((p) => (
          <li key={p.id} className="border-b border-neutral-100 pb-4 dark:border-neutral-900">
            <Link
              href={`/posts/${p.slug}`}
              className="text-lg font-medium text-neutral-900 hover:underline dark:text-neutral-100"
            >
              {p.title}
            </Link>
            <div className="mt-1 text-xs text-neutral-500">
              Updated {p.updatedAt.toLocaleDateString()}
            </div>
          </li>
        ))}
      </ul>
      {posts.length === 0 && (
        <p className="text-sm text-neutral-500">No public posts yet.</p>
      )}
    </main>
  );
}
