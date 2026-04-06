import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = { markdown: string };

export function MarkdownContent({ markdown }: Props) {
  return (
    <div className="prose prose-neutral max-w-none dark:prose-invert prose-pre:rounded-lg prose-pre:border prose-pre:border-neutral-200 prose-pre:bg-neutral-50 dark:prose-pre:border-neutral-800 dark:prose-pre:bg-neutral-950">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
    </div>
  );
}
