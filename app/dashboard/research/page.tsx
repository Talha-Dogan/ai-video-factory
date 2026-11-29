import Link from "next/link";
import { Microscope } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { db } from "@/lib/db";

export default async function ResearchPage() {
  const sources = await db.researchSource.findMany({
    orderBy: { retrievedAt: "desc" },
    take: 25,
  });

  return (
    <div>
      <PageHeader
        title="Araştırma Stüdyosu"
        description="Seçilen konular için toplanan kaynaklar ve doğrulanmış olgu iddiaları"
      />
      <Link className="mb-4 inline-block text-accent underline" href="/dashboard/production">Üretim projesini aç</Link>
      {sources.length === 0 ? (
        <EmptyState
          icon={Microscope}
          title="Henüz bir araştırma kaydı yok"
          description="Research Agent, bir konu seçildiğinde akademik ve resmi kaynakları burada listeleyecek."
        />
      ) : (
        <ul className="space-y-3">
          {sources.map((s) => (
            <li key={s.id} className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-medium text-text">{s.title}</p>
              <p className="mt-1 text-xs text-text-dim">{s.url}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
