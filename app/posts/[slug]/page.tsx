import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { MarkdownContent } from "@/components/markdown-content";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PostVisibility } from "@prisma/client";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export default async function PostPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  const { slug } = params;

  const post = await prisma.post.findFirst({
    where: {
      slug,
      OR: [
        { visibility: PostVisibility.public },
        ...(session?.user?.id
          ? [{ visibility: PostVisibility.private, authorId: session.user.id }]
          : []),
      ],
    },
  });

  if (!post) {
    notFound();
  }

  const canEdit = session?.user?.id === post.authorId;

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{post.title}</h1>
          <p className="mt-2 text-sm text-neutral-500">
            {post.visibility === "private" ? "Private" : "Public"} · Updated{" "}
            {post.updatedAt.toLocaleDateString()}
          </p>
        </div>
        {canEdit && (
          <Link
            href={`/posts/${post.slug}/edit`}
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700"
          >
            Edit
          </Link>
        )}
      </div>
      <MarkdownContent markdown={post.body} />
    </article>
  );
}
