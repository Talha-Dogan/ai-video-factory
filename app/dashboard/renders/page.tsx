import Link from "next/link";
import { ListVideo } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { db } from "@/lib/db";

export default async function RendersPage() {
  const jobs = await db.renderJob.findMany({
    orderBy: { queuedAt: "desc" },
    take: 25,
    include: { project: { select: { title: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Render Kuyruğu"
        description="Arka planda çalışan Remotion render işleri ve gerçek ilerleme durumu"
      />
      <Link className="mb-4 inline-block text-accent underline" href="/dashboard/production">Üretim projesini aç</Link>
      {jobs.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Render kuyruğunda iş yok"
          description="MP4 dışa aktarma başlatıldığında render worker'ın gerçek ilerlemesi burada görünecek."
        />
      ) : (
        <ul className="space-y-3">
          {jobs.map((j) => (
            <li key={j.id} className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-medium text-text">{j.project.title}</p>
              <p className="mt-1 text-xs text-text-dim">
                Durum: {j.status} · İlerleme: %{j.progress.toFixed(0)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
