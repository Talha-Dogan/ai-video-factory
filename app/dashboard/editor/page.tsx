import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";

export default function EditorPage() {
  return (
    <div>
      <PageHeader
        title="Video Editörü"
        description="Gömülü Remotion Player ile dikey önizleme, zaman çizelgesi ve altyazı düzenleyici"
      />
      <Link className="mb-4 inline-block text-accent underline" href="/dashboard/production">Üretim projesini aç</Link>
      <EmptyState
        icon={Clapperboard}
        title="Düzenlenecek bir proje yok"
        description="Bir proje sahne spesifikasyonu ve ses üretimini tamamladığında, @remotion/player tabanlı editör burada açılacak."
      />
    </div>
  );
}
