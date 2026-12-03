import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

export function Panel<T extends ElementType = "div">({
  as,
  className = "",
  children,
  ...rest
}: {
  as?: T;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className" | "children">) {
  const Tag = (as ?? "div") as ElementType;
  return (
    <Tag className={`rounded-xl border border-border bg-surface p-5 ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
