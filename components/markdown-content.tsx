import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypePrettyCode from "rehype-pretty-code";

type Props = { markdown: string };

export function MarkdownContent({ markdown }: Props) {
  return (
    <div className="prose prose-neutral max-w-none dark:prose-invert prose-pre:rounded-lg prose-pre:border prose-pre:border-neutral-200 dark:prose-pre:border-neutral-800">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          [
            rehypePrettyCode,
            {
              theme: "github-dark-dimmed",
            },
          ],
        ]}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
