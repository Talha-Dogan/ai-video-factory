import "./studio.css";
import "./panel.css";
import "./workbench.css";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Shell } from "@/components/dashboard/shell";
import { getCurrentUser } from "@/lib/auth/current-user";
import { DASHBOARD_THEME_COOKIE } from "@/lib/dashboard-theme";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [cookieStore, alerts] = await Promise.all([
    cookies(),
    db.activityLog.findMany({
      where: { level: { in: ["WARN", "ERROR"] }, OR: [{ userId: user.id }, { project: { userId: user.id } }] },
      select: { id: true, message: true, createdAt: true, projectId: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }).catch(() => null),
  ]);
  const theme = cookieStore.get(DASHBOARD_THEME_COOKIE)?.value === "light" ? "light" : "dark";
  const notices = alerts?.map(({ createdAt, ...alert }) => ({ ...alert, time: createdAt.toLocaleString("tr-TR") })) ?? null;

  return <Shell name={user.name || user.email} initialTheme={theme} notices={notices}>{children}</Shell>;
}
