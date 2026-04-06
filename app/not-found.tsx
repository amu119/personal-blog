import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        This page does not exist or you do not have access.
      </p>
      <Link href="/" className="mt-6 inline-block text-sm underline">
        Back home
      </Link>
    </main>
  );
}
