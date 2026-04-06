import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import type { PostVisibility } from "@prisma/client";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json([]);
  }

  const session = await getServerSession(authOptions);

  const visibilityClause = session?.user?.id
    ? Prisma.sql`(p.visibility = 'public'::"PostVisibility" OR p."authorId" = ${session.user.id})`
    : Prisma.sql`(p.visibility = 'public'::"PostVisibility")`;

  const rows = await prisma.$queryRaw<
    { id: string; title: string; slug: string; visibility: PostVisibility; rank: number }[]
  >(Prisma.sql`
    SELECT p.id, p.title, p.slug, p.visibility,
           ts_rank(p."searchVector", plainto_tsquery('simple', ${q})) AS rank
    FROM "Post" p
    WHERE ${visibilityClause}
      AND p."searchVector" @@ plainto_tsquery('simple', ${q})
    ORDER BY rank DESC, p."updatedAt" DESC
    LIMIT 50
  `);

  return NextResponse.json(rows);
}
