import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { PostForm } from "@/components/post-form";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export default async function EditPostPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const post = await prisma.post.findFirst({
    where: { slug: params.slug, authorId: session.user.id },
  });

  if (!post) {
    notFound();
  }

  return (
    <main>
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <h1 className="text-2xl font-semibold">Edit post</h1>
      </div>
      <PostForm
        mode="edit"
        initial={{
          id: post.id,
          title: post.title,
          slug: post.slug,
          body: post.body,
          visibility: post.visibility,
        }}
      />
    </main>
  );
}
