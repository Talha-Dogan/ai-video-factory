import Link from "next/link";
import { Library } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { db } from "@/lib/db";

export default async function LibraryPage() {
  const videos = await db.generatedVideo.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: { project: { select: { title: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Video Kütüphanesi"
        description="Tamamlanmış projeler — önizleme, indirme ve yeniden düzenleme"
      />
      <Link className="mb-4 inline-block text-accent underline" href="/dashboard/production">Üretim projesini aç</Link>
      {videos.length === 0 ? (
        <EmptyState
          icon={Library}
          title="Henüz tamamlanmış bir video yok"
          description="Kalite kontrolünden geçen her video burada, kaynakları ve üretim maliyetiyle birlikte listelenecek."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <li key={v.id} className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-medium text-text">{v.project.title}</p>
              <video controls preload="metadata" className="max-h-80" src={"/api/production/media/"+v.id}/>
              <a className="mr-4 text-accent" href={"/api/production/media/"+v.id+"?download"}>MP4 indir</a>
              <Link href={"/dashboard/production?project="+v.projectId}>Projeyi aç</Link>
              <p className="mt-1 text-xs text-text-dim">{v.durationSec.toFixed(0)}s</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
