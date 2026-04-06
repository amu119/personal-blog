"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Hit = { id: string; title: string; slug: string };

export function HomeSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const [q, setQ] = useState(initialQ);
  const [results, setResults] = useState<Hit[] | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setResults([]);
        return;
      }
      setResults((await res.json()) as Hit[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQ.trim()) {
      void runSearch(initialQ);
    } else {
      setResults(null);
    }
  }, [initialQ, runSearch]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = q.trim();
    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    router.push(trimmed ? `/?${params.toString()}` : "/");
    void runSearch(trimmed);
  }

  return (
    <section className="mb-10">
      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span className="font-medium text-neutral-800 dark:text-neutral-200">Search</span>
          <input
            className="rounded-md border border-neutral-300 px-3 py-2 text-base dark:border-neutral-700 dark:bg-neutral-950"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search titles and body…"
            aria-label="Search posts"
          />
        </label>
        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
        >
          Search
        </button>
      </form>
      {loading && <p className="mt-3 text-sm text-neutral-500">Searching…</p>}
      {results && results.length === 0 && !loading && (
        <p className="mt-3 text-sm text-neutral-500">No results.</p>
      )}
      {results && results.length > 0 && (
        <ul className="mt-4 space-y-2">
          {results.map((h) => (
            <li key={h.id}>
              <Link
                href={`/posts/${h.slug}`}
                className="text-neutral-900 underline-offset-2 hover:underline dark:text-neutral-100"
              >
                {h.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
