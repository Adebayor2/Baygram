"use client";

import Link from "next/link";

export function LinkedText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const parts = text.split(/([#@][A-Za-z0-9_]+)/g);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        const hashtag = /^#([A-Za-z0-9_]+)$/.exec(part);
        if (hashtag) {
          return (
            <Link
              key={`${part}-${index}`}
              href={`/explore/tags/${encodeURIComponent(hashtag[1])}`}
              className="font-medium text-navy underline"
            >
              {part}
            </Link>
          );
        }
        const mention = /^@([A-Za-z0-9_]+)$/.exec(part);
        if (mention) {
          return (
            <Link
              key={`${part}-${index}`}
              href={`/${encodeURIComponent(mention[1])}`}
              className="font-medium text-navy underline"
            >
              {part}
            </Link>
          );
        }
        return <span key={`${index}-${part}`}>{part}</span>;
      })}
    </span>
  );
}
