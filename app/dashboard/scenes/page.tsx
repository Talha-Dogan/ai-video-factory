import Link from "next/link";
import { Boxes } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { db } from "@/lib/db";

export default async function ScenesPage() {
  const scenes = await db.scene.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  return (
    <div>
      <PageHeader
        title="Sahne Stüdyosu"
        description="Prosedürel 3B/2B sahne spesifikasyonları ve render durumları"
      />
      <Link className="mb-4 inline-block text-accent underline" href="/dashboard/production">Üretim projesini aç</Link>
      {scenes.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="Henüz bir sahne spesifikasyonu yok"
          description="Scene Planning Agent, onaylı ses zaman çizelgesinden SceneSpec JSON üretecek ve Three.js/Remotion motoru burada önizlenecek."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {scenes.map((s) => (
            <li key={s.id} className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-medium text-text">{s.template}</p>
              <p className="mt-1 text-xs text-text-dim">Durum: {s.status}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
