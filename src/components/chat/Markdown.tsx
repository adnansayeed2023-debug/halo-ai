"use client";
import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Code2, Copy, Play } from "lucide-react";

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: React.ReactNode } }).props.children);
  }
  return "";
}

function CodeBlock({ children }: { children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState(false);
  const child = Array.isArray(children) ? children[0] : children;
  const className = (child as { props?: { className?: string } })?.props?.className ?? "";
  const lang = /language-(\w+)/.exec(className)?.[1] ?? "code";
  const code = textOf(children).replace(/\n$/, "");
  const previewable = lang === "html" || lang === "svg" || (lang === "xml" && code.trimStart().startsWith("<svg"));
  const srcDoc = lang === "html" ? code : `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh">${code}</body>`;

  return (
    <div className="not-prose my-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-1.5 text-xs text-zinc-500 dark:border-zinc-800">
        <span>{lang}</span>
        <div className="flex items-center gap-1">
        {previewable && (
          <button
            onClick={() => setPreview((p) => !p)}
            className="flex items-center gap-1 rounded px-2 py-1 hover:bg-zinc-200 dark:hover:bg-zinc-800"
          >
            {preview ? <Code2 size={14} /> : <Play size={14} />} {preview ? "Code" : "Preview"}
          </button>
        )}
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="flex items-center gap-1 rounded px-2 py-1 hover:bg-zinc-200 dark:hover:bg-zinc-800"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
        </button>
        </div>
      </div>
      {preview ? (
        <iframe
          title="Code preview"
          sandbox="allow-scripts allow-forms allow-modals"
          srcDoc={srcDoc}
          className="h-[420px] w-full bg-white"
        />
      ) : (
        <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed">{children}</pre>
      )}
    </div>
  );
}

export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="prose prose-zinc max-w-none dark:prose-invert prose-pre:p-0 prose-code:before:content-none prose-code:after:content-none prose-a:text-halo-600 dark:prose-a:text-halo-400 prose-headings:font-display prose-headings:tracking-tight prose-p:leading-[1.7]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          code: ({ className, children, ...props }) =>
            className ? (
              <code className={className} {...props}>{children}</code>
            ) : (
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[0.9em] dark:bg-zinc-800" {...props}>{children}</code>
            ),
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto"><table>{children}</table></div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
