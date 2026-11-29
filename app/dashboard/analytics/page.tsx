import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { db } from "@/lib/db";

export default async function AnalyticsPage() {
  const day = new Date();
  day.setUTCHours(0,0,0,0);
  const month = new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),1));
  const sumSince = (from:Date) => db.apiUsage.aggregate({where:{createdAt:{gte:from}},_sum:{costUsd:true}});
  const [usageByProvider,today,thisMonth] = await Promise.all([db.apiUsage.groupBy({
    by: ["provider"],
    _sum: { costUsd: true, inputTokens: true, outputTokens: true, characters: true },
  }),sumSince(day),sumSince(month)]);

  const totalCost = usageByProvider.reduce((sum, row) => sum + Number(row._sum.costUsd ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Analitik"
        description="Sağlayıcı başına kullanım, maliyet ve video üretim verimliliği"
      />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Kaydedilen AI maliyeti" value={`$${totalCost.toFixed(4)}`} />
        <StatCard label="Bugün (UTC)" value={`$${Number(today._sum.costUsd??0).toFixed(4)}`} />
        <StatCard label="Bu ay (UTC)" value={`$${Number(thisMonth._sum.costUsd??0).toFixed(4)}`} />
      </div>

      {usageByProvider.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Henüz kullanım verisi yok"
          description="OpenRouter ve ElevenLabs çağrıları yapıldıkça token/karakter kullanımı ve maliyet dökümü burada görünecek."
        />
      ) : (
        <ul className="space-y-3">
          {usageByProvider.map((row) => (
            <li key={row.provider} className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-medium text-text">{row.provider}</p>
              <p className="mt-1 text-xs text-text-dim">
                ${Number(row._sum.costUsd ?? 0).toFixed(4)} · {row._sum.inputTokens??0} giriş / {row._sum.outputTokens??0} çıkış tokenı · {row._sum.characters??0} karakter
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
