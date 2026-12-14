"use client";

import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/ui";

export function PlaceholderPage({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
}) {
  return (
    <section className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-8">
      <h1 className="type-h1">{title}</h1>
      <EmptyState title="Coming soon" description={description} icon={icon} />
    </section>
  );
}
