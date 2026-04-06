"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type PostFormInitial = {
  id: string;
  title: string;
  slug: string;
  body: string;
  visibility: "public" | "private";
};

export function PostForm({
  mode,
  initial,
}: {
  mode: "create" | "edit";
  initial?: PostFormInitial;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [visibility, setVisibility] = useState<"public" | "private">(
    initial?.visibility ?? "public",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (mode === "create") {
        const res = await fetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, slug, body, visibility }),
        });
        if (!res.ok) {
          setError("Could not create post.");
          return;
        }
        const p = (await res.json()) as { slug: string };
        router.push(`/posts/${p.slug}`);
        router.refresh();
        return;
      }
      if (!initial) return;
      const res = await fetch(`/api/posts/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, slug, body, visibility }),
      });
      if (!res.ok) {
        setError("Could not update post.");
        return;
      }
      const p = (await res.json()) as { slug: string };
      router.push(`/posts/${p.slug}`);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-8"
    >
      {error && <p className="text-sm text-red-600">{error}</p>}
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-neutral-800 dark:text-neutral-200">Title</span>
        <input
          className="rounded-md border border-neutral-300 px-3 py-2 text-base dark:border-neutral-700 dark:bg-neutral-950"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-neutral-800 dark:text-neutral-200">Slug</span>
        <input
          className="rounded-md border border-neutral-300 px-3 py-2 font-mono text-sm dark:border-neutral-700 dark:bg-neutral-950"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="auto from title if empty"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-neutral-800 dark:text-neutral-200">Visibility</span>
        <select
          className="rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as "public" | "private")}
        >
          <option value="public">Public</option>
          <option value="private">Private (signed-in author only)</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-neutral-800 dark:text-neutral-200">Body (Markdown)</span>
        <textarea
          className="min-h-[280px] rounded-md border border-neutral-300 px-3 py-2 font-mono text-sm dark:border-neutral-700 dark:bg-neutral-950"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white"
      >
        {pending ? "Saving…" : mode === "create" ? "Publish" : "Save changes"}
      </button>
    </form>
  );
}
