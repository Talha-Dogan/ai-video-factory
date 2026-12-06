import { saveModelConfigAction } from "@/lib/settings/actions";

export function ModelConfigRow({
  agentRole,
  label,
  record,
}: {
  agentRole: string;
  label: string;
  record: { modelId: string; fallbackModelId: string | null } | null;
}) {
  return (
    <form id={`model-${agentRole}`} action={saveModelConfigAction} className="grid scroll-mt-16 grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 py-2 target:outline target:outline-accent">
      <input type="hidden" name="agentRole" value={agentRole} />
      <span className="text-sm text-text">{label}</span>
      <input
        name="modelId"
        defaultValue={record?.modelId ?? (agentRole === "TREND" ? "openrouter/free" : "")}
        placeholder="örn. openai/gpt-4o-mini"
        className="rounded-md border border-border bg-surface-2 px-2 py-1.5 text-xs text-text outline-none focus:border-accent"
      />
      <input
        name="fallbackModelId"
        defaultValue={record?.fallbackModelId ?? ""}
        placeholder="yedek model (opsiyonel)"
        className="rounded-md border border-border bg-surface-2 px-2 py-1.5 text-xs text-text outline-none focus:border-accent"
      />
      <button
        type="submit"
        className="rounded-md border border-border px-2.5 py-1.5 text-xs text-text-dim transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
      >
        Kaydet
      </button>
    </form>
  );
}
