import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  TrendingUp,
  Clapperboard,
  Library,
  BarChart3,
  Settings,
  ScrollText,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard/overview", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/dashboard/trends", label: "Trend Keşfi", icon: TrendingUp },
  { href: "/dashboard/production", label: "Proje Üretimi", icon: Clapperboard },
  { href: "/dashboard/library", label: "Video Kütüphanesi", icon: Library },
  { href: "/dashboard/analytics", label: "Analitik", icon: BarChart3 },
  { href: "/dashboard/settings", label: "API Ayarları", icon: Settings },
  { href: "/dashboard/logs", label: "Sistem Günlükleri", icon: ScrollText },
];
