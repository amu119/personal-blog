import { PostForm } from "@/components/post-form";

export default function NewPostPage() {
  return (
    <main>
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <h1 className="text-2xl font-semibold">New post</h1>
      </div>
      <PostForm mode="create" />
    </main>
  );
}
