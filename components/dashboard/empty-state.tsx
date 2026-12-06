import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
        <Icon className="h-5 w-5 text-text-dim" />
      </div>
      <p className="mt-4 text-sm font-medium text-text">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-text-dim">{description}</p>
    </div>
  );
}
