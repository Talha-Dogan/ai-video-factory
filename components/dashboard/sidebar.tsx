"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard } from "lucide-react";
import { motion } from "motion/react";
import { NAV_ITEMS } from "@/lib/nav";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface md:flex">
      <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-surface-2">
          <Clapperboard className="h-4 w-4 text-accent" />
        </span>
        <span className="text-sm font-semibold tracking-tight text-text">AI Video Factory</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname?.startsWith(item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                    active
                      ? "bg-surface-2 text-text"
                      : "text-text-dim hover:bg-surface-2 hover:text-text"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-bar"
                      className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-accent"
                      transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    />
                  )}
                  <Icon className={`h-4 w-4 ${active ? "text-accent" : ""}`} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
