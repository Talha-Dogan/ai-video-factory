import Link from "next/link";
import { Library, Download, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Panel } from "@/components/dashboard/panel";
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
      <Link
        className="mb-4 inline-flex items-center gap-1 text-sm text-accent hover:underline"
        href="/dashboard/production"
      >
        Üretim projesini aç
      </Link>
      {videos.length === 0 ? (
        <EmptyState
          icon={Library}
          title="Henüz tamamlanmış bir video yok"
          description="Kalite kontrolünden geçen her video burada, kaynakları ve üretim maliyetiyle birlikte listelenecek."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <Panel as="li" key={v.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-text">{v.project.title}</p>
                <span className="shrink-0 text-xs text-text-dim">{v.durationSec.toFixed(0)}s</span>
              </div>
              <video controls preload="metadata" className="w-full rounded-lg" src={"/api/production/media/"+v.id}/>
              <div className="flex items-center gap-4 text-sm">
                <a className="inline-flex items-center gap-1 text-text-dim hover:text-text" href={"/api/production/media/"+v.id+"?download"}>
                  <Download className="h-3.5 w-3.5" /> MP4 indir
                </a>
                <Link className="inline-flex items-center gap-1 text-text-dim hover:text-text" href={"/dashboard/production?project="+v.projectId}>
                  <ArrowUpRight className="h-3.5 w-3.5" /> Projeyi aç
                </Link>
              </div>
            </Panel>
          ))}
        </ul>
      )}
    </div>
  );
}
