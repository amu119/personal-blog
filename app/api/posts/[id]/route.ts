import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import { PostVisibility } from "@prisma/client";

type RouteContext = { params: { id: string } };

export async function GET(_req: Request, context: RouteContext) {
  const { id } = context.params;
  const session = await getServerSession(authOptions);

  const post = await prisma.post.findFirst({
    where: {
      id,
      OR: [
        { visibility: PostVisibility.public },
        ...(session?.user?.id
          ? [{ visibility: PostVisibility.private, authorId: session.user.id }]
          : []),
      ],
    },
  });

  if (!post) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(post);
}

export async function PATCH(req: Request, context: RouteContext) {
  const { id } = context.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.post.findFirst({
    where: { id, authorId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const title =
    typeof body?.title === "string" ? body.title.trim() : existing.title;
  const text = typeof body?.body === "string" ? body.body : existing.body;
  const visibility =
    body?.visibility === "private"
      ? PostVisibility.private
      : body?.visibility === "public"
        ? PostVisibility.public
        : existing.visibility;
  const slugInput = typeof body?.slug === "string" ? body.slug : "";
  const slug = slugify(slugInput || title);

  try {
    const post = await prisma.post.update({
      where: { id },
      data: { title, body: text, visibility, slug },
    });
    return NextResponse.json(post);
  } catch {
    return NextResponse.json({ error: "Could not update post" }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { id } = context.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.post.findFirst({
    where: { id, authorId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.post.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
