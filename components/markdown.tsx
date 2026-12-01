"use client";
import { memo, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import { obsidianToMarkdown } from "@/lib/obsidian";
import { fixMath } from "@/lib/math";
import type { Item } from "@/lib/types";

export interface StudyLink {
  itemId: string;
  page: number; // 0 = item itself
  external: boolean; // another item than the one being read
}

interface Props {
  source: string;
  slug: string;
  items: Item[];
  current?: Item;
  className?: string;
  obsidian?: boolean;
  onLink?: (l: StudyLink) => void;
}

function MarkdownImpl({ source, slug, items, current, className, obsidian = true, onLink }: Props) {
  const md = useMemo(
    () => (obsidian ? obsidianToMarkdown(source, slug, items, current) : fixMath(source)),
    [source, slug, items, current, obsidian],
  );
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={obsidian ? [rehypeRaw, rehypeKatex] : [rehypeKatex]}
        urlTransform={(u) => u}
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith("study://")) {
              const [itemId, page, x] = href.slice(8).split("/");
              const isPage = Number(page) > 0;
              return (
                <a
                  href="#"
                  className={isPage ? "page-link" : undefined}
                  data-page={isPage && !x ? page : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    onLink?.({ itemId, page: Number(page), external: !!x });
                  }}
                >
                  {children}
                </a>
              );
            }
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            );
          },
          // eslint-disable-next-line @next/next/no-img-element
          img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" />,
        }}
      >
        {md}
      </ReactMarkdown>
    </div>
  );
}

export const Markdown = memo(MarkdownImpl);
