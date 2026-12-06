import { Clapperboard } from "lucide-react";

export default function Loading() {
  return <div role="status" className="grid min-h-[64vh] place-content-center justify-items-center gap-4">
    <Clapperboard className="text-accent" size={36} />
    <p>Stüdyo yükleniyor…</p>
    <div className="studio-loader" aria-hidden="true" />
  </div>;
}
