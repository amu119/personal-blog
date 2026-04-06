"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

export function SiteHeader() {
  const { data: session, status } = useSession();

  return (
    <header className="border-b border-neutral-200 bg-white/80 backdrop-blur dark:border-neutral-800 dark:bg-black/80">
      <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-4 px-4 py-3 text-sm">
        <Link href="/" className="font-medium text-neutral-900 dark:text-neutral-100">
          Home
        </Link>
        <Link href="/posts" className="text-neutral-700 hover:underline dark:text-neutral-300">
          Posts
        </Link>
        {session && (
          <>
            <Link href="/posts/new" className="text-neutral-700 hover:underline dark:text-neutral-300">
              New post
            </Link>
            <span className="text-neutral-500 dark:text-neutral-400">{session.user.email}</span>
            <button
              type="button"
              className="ml-auto rounded-md border border-neutral-300 px-3 py-1 text-neutral-800 hover:bg-neutral-50 dark:border-neutral-600 dark:text-neutral-200 dark:hover:bg-neutral-900"
              onClick={() => signOut({ callbackUrl: "/" })}
            >
              Sign out
            </button>
          </>
        )}
        {!session && status !== "loading" && (
          <span className="ml-auto flex gap-3">
            <Link href="/login" className="text-neutral-700 hover:underline dark:text-neutral-300">
              Login
            </Link>
            <Link href="/register" className="text-neutral-700 hover:underline dark:text-neutral-300">
              Register
            </Link>
          </span>
        )}
      </nav>
    </header>
  );
}
