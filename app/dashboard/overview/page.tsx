import { Activity } from "lucide-react";
import { StudioComposer } from "@/components/dashboard/studio-composer";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { getOverviewStats } from "@/lib/queries/overview";
import { db } from "@/lib/db";

function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatTimestamp(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export default async function OverviewPage() {
  const [stats, models] = await Promise.all([
    getOverviewStats(),
    db.modelConfiguration.findMany({
      where: { agentRole: { in: ["EDITORIAL", "TREND"] } },
      select: { agentRole: true, modelId: true },
    }),
  ]);
  const model = models.find((item) => item.agentRole === "EDITORIAL")?.modelId
    ?? models.find((item) => item.agentRole === "TREND")?.modelId
    ?? null;

  return (
    <div className="space-y-6">
      <StudioComposer model={model} />

      <details className="production-overview">
        <summary>Üretim özeti</summary>
        <div className="mt-4 space-y-8">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <StatCard label="Keşfedilen trend (toplam)" value={stats.totalTrendCandidates} />
            <StatCard label="Bugünün 5 trendi" value={stats.todaysTrendCandidates} />
            <StatCard label="Seçim bekleyen konu" value={stats.trendsAwaitingSelection} />
            <StatCard label="Aktif video projesi" value={stats.activeProjects} />
            <StatCard label="Üretilen senaryo" value={stats.scriptsGenerated} />
            <StatCard label="Üretilen seslendirme" value={stats.voiceoversGenerated} />
            <StatCard label="Render edilen sahne" value={stats.scenesRendering} />
            <StatCard label="Aktif render işi" value={stats.activeRenderJobs} />
            <StatCard label="Tamamlanan video" value={stats.completedVideos} />
            <StatCard label="Başarısız görev" value={stats.failedProjects} />
            <StatCard label="Günlük AI kullanımı" value={formatCurrency(stats.dailyUsageCost)} />
            <StatCard
              label="Tahmini / Gerçek üretim maliyeti"
              value={`${formatCurrency(stats.estimatedActiveCost)} / ${formatCurrency(stats.actualTotalCost)}`}
            />
          </div>

          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-dim">Canlı iş akışı</h2>
            {stats.recentActivity.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="Henüz bir aktivite yok"
                description="Bir trend taraması başlattığınızda veya bir agent çalıştığında burada gerçek zamanlı kayıtlar görünecek."
              />
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
                {stats.recentActivity.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-surface-2">
                    <div>
                      <span className="text-text">{entry.message}</span>
                      {entry.project && (
                        <span className="ml-2 text-text-dim">· {entry.project.title}</span>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-text-dim">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
