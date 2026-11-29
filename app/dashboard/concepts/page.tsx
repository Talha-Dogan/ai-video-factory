import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { db } from "@/lib/db";

export default async function ConceptsPage() {
  const concepts = await db.videoConcept.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: { project: { select: { title: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Video Konseptleri"
        description="Editorial Agent tarafından seçilen konular için üretilen video konseptleri"
      />
      <Link className="mb-4 inline-block text-accent underline" href="/dashboard/production">Üretim projesini aç</Link>
      {concepts.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="Henüz bir video konsepti yok"
          description="Bir trend konusu seçildiğinde Editorial Agent burada bir başlık, kanca ve hikaye anlatım açısı üretecek."
        />
      ) : (
        <ul className="space-y-3">
          {concepts.map((c) => (
            <li key={c.id} className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-medium text-text">{c.englishTitle}</p>
              <p className="mt-1 text-xs text-text-dim">{c.project.title}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
