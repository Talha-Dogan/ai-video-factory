import { saveProviderKeyAction, testProviderConnectionAction } from "@/lib/settings/actions";
import { maskSecret, decryptSecret } from "@/lib/crypto";
import { Panel } from "@/components/dashboard/panel";
import { Badge } from "@/components/dashboard/badge";

const STATUS_TONE: Record<string, "success" | "danger" | "neutral"> = {
  SUCCESS: "success",
  FAILED: "danger",
  UNTESTED: "neutral",
};

const STATUS_LABEL: Record<string, string> = {
  SUCCESS: "Bağlandı",
  FAILED: "Başarısız",
  UNTESTED: "Test edilmedi",
};

export function ProviderKeyCard({
  provider,
  title,
  description,
  record,
}: {
  provider: "OPENROUTER" | "ELEVENLABS" | "YOUTUBE" | "WEB_SEARCH" | "GOOGLE_AI_STUDIO";
  title: string;
  description: string;
  record: {
    encryptedApiKey: string | null;
    lastTestStatus: string;
    lastTestMessage: string | null;
    lastTestedAt: Date | null;
  } | null;
}) {
  const maskedKey = record?.encryptedApiKey ? maskSecret(decryptSecret(record.encryptedApiKey)) : null;
  const status = record?.lastTestStatus ?? "UNTESTED";
  const emptyPlaceholder = provider === "WEB_SEARCH"
    ? "İsteğe bağlı — Brave Search anahtarını daha sonra ekleyebilirsiniz"
    : provider === "GOOGLE_AI_STUDIO"
    ? "İsteğe bağlı — aistudio.google.com üzerinden alınan anahtarı girin"
    : "API anahtarını girin";

  return (
    <Panel>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-text">{title}</h3>
          <p className="mt-1 text-xs text-text-dim">{description}</p>
        </div>
        <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
      </div>

      <form action={saveProviderKeyAction} className="mt-4 flex gap-2">
        <input type="hidden" name="provider" value={provider} />
        <input
          type="password"
          name="apiKey"
          placeholder={maskedKey ? `Kayıtlı: ${maskedKey} - değiştirmek için yeni anahtar girin` : emptyPlaceholder}
          className="flex-1 rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
        />
        <button
          type="submit"
          className="rounded-md border border-border px-3 py-2 text-sm text-text transition-colors hover:border-border-strong hover:bg-surface-2"
        >
          Kaydet
        </button>
      </form>

      <form action={testProviderConnectionAction} className="mt-2 flex items-center justify-between">
        <input type="hidden" name="provider" value={provider} />
        <p className="text-xs text-text-dim">{record?.lastTestMessage ?? "Henüz test edilmedi."}</p>
        <button
          type="submit"
          className="shrink-0 rounded-md border border-border px-3 py-1.5 text-xs text-text-dim transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
        >
          Bağlantıyı test et
        </button>
      </form>
    </Panel>
  );
}
