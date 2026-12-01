"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { WIKI_LINK_RE, safeExternalUrl } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function MarkdownPreview({
  content,
  onWikiLink,
  existingTitles,
  className,
}: {
  content: string;
  onWikiLink?: (title: string) => void;
  existingTitles?: Set<string>;
  className?: string;
}) {
  const prepared = content.replace(
    WIKI_LINK_RE,
    (_match, target: string, alias: string | undefined) =>
      `[${alias?.trim() || target.trim()}](wiki:${encodeURIComponent(target.trim())})`,
  );

  if (!content.trim()) {
    return (
      <div className="flex h-full min-h-48 items-center justify-center text-center">
        <div>
          <p className="text-[12px] text-faint">Пока пусто</p>
          <p className="mt-1 text-[10px] text-faint/70">
            Начните печатать — предпросмотр появится справа
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("prose-dros", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children, ...props }) {
            if (href?.startsWith("wiki:")) {
              const title = decodeURIComponent(href.slice(5));
              const exists = existingTitles?.has(title.toLowerCase()) ?? true;
              return (
                <a
                  href={href}
                  className={exists ? "wiki-link" : "wiki-link wiki-link-missing"}
                  onClick={(event) => {
                    event.preventDefault();
                    onWikiLink?.(title);
                  }}
                  {...props}
                >
                  {children}
                  {!exists && (
                    <span className="ml-1 font-mono text-[9px] uppercase tracking-wider opacity-60">
                      новая
                    </span>
                  )}
                </a>
              );
            }
            const target =
              href && (href.startsWith("/") || href.startsWith("#"))
                ? href
                : safeExternalUrl(href);
            if (!target) {
              return <span {...props}>{children}</span>;
            }
            return (
              <a href={target} target="_blank" rel="noreferrer noopener" {...props}>
                {children}
              </a>
            );
          },
          img({ src, alt, ...props }) {
            // react-markdown вычищает javascript:-ссылки в пустую строку —
            // не рендерим «битую» картинку и не шлём лишний запрос.
            if (!src) return null;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt={alt ?? ""}
                loading="lazy"
                referrerPolicy="no-referrer"
                {...props}
              />
            );
          },
        }}
      >
        {prepared}
      </ReactMarkdown>
    </div>
  );
}
