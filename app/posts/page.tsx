import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PostVisibility } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function PostsPage() {
  const session = await getServerSession(authOptions);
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

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Posts</h1>
        {session && (
          <Link
            href="/posts/new"
            className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
          >
            New post
          </Link>
        )}
      </div>
      <ul className="space-y-4">
        {posts.map((p) => (
          <li
            key={p.id}
            className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-100 pb-4 dark:border-neutral-900"
          >
            <div>
              <Link
                href={`/posts/${p.slug}`}
                className="text-lg font-medium text-neutral-900 hover:underline dark:text-neutral-100"
              >
                {p.title}
              </Link>
              <div className="mt-1 text-xs text-neutral-500">
                {p.visibility === "private" ? "Private" : "Public"} · Updated{" "}
                {p.updatedAt.toLocaleDateString()}
              </div>
            </div>
            {session && (
              <Link
                href={`/posts/${p.slug}/edit`}
                className="text-sm text-neutral-600 underline-offset-2 hover:underline dark:text-neutral-400"
              >
                Edit
              </Link>
            )}
          </li>
        ))}
      </ul>
      {posts.length === 0 && (
        <p className="text-sm text-neutral-500">No posts yet.</p>
      )}
    </main>
  );
}
