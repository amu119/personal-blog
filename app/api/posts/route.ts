import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import { PostVisibility } from "@prisma/client";

export async function GET() {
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

  return NextResponse.json(posts);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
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
  } catch {
    return NextResponse.json({ error: "Could not create post" }, { status: 400 });
  }
}
