import {VoicePicker} from "@/components/settings/voice-picker";
import { PageHeader } from "@/components/dashboard/page-header";
import { Panel } from "@/components/dashboard/panel";
import { ProviderKeyCard } from "@/components/settings/provider-key-card";
import { ModelConfigRow } from "@/components/settings/model-config-row";
import { saveElevenLabsOptionsAction } from "@/lib/settings/actions";
import { getInfraStatus } from "@/lib/infra/status";
import { db } from "@/lib/db";

const AGENT_ROLE_LABELS: Record<string, string> = {
  TREND: "Trend Agent",
  RESEARCH: "Research Agent",
  EDITORIAL: "Editorial Agent",
  SCRIPT: "Script Agent",
  STORYBOARD: "Storyboard Agent",
  AUDIO_PLANNING: "Audio Planning Agent",
  SCENE_PLANNING: "Scene Planning Agent",
  CAPTION: "Caption Agent",
  QUALITY_CONTROL: "Quality Control Agent",
};

export default async function SettingsPage() {
  const [providerConfigs, modelConfigs, infraStatus] = await Promise.all([
    db.providerConfiguration.findMany(),
    db.modelConfiguration.findMany(),
    getInfraStatus(),
  ]);

  const byProvider = Object.fromEntries(providerConfigs.map((p) => [p.provider, p]));
  const byAgent = Object.fromEntries(modelConfigs.map((m) => [m.agentRole, m]));
  const elevenLabsConfig = (byProvider.ELEVENLABS?.config as Record<string, unknown>) ?? {};

  return (
    <div className="space-y-8">
      <PageHeader
        title="API Ayarları"
        description="Tüm sağlayıcı anahtarları sunucu tarafında saklanır ve dinlenme halinde şifrelenir"
      />

      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-dim">Sağlayıcılar</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ProviderKeyCard
            provider="OPENROUTER"
            title="OpenRouter"
            description="Trend analizi, araştırma, senaryo ve sahne planlama agent'ları için AI zekâ katmanı"
            record={byProvider.OPENROUTER ?? null}
          />
          <ProviderKeyCard
            provider="ELEVENLABS"
            title="ElevenLabs"
            description="İngilizce seslendirme üretimi"
            record={byProvider.ELEVENLABS ?? null}
          />
          <ProviderKeyCard
            provider="YOUTUBE"
            title="YouTube Data API"
            description="Trend keşfi için video/kanal metrikleri"
            record={byProvider.YOUTUBE ?? null}
          />
          <ProviderKeyCard
            provider="WEB_SEARCH"
            title="Web Araması (Brave Search)"
            description="Trend keşfi ve araştırma için web araması"
            record={byProvider.WEB_SEARCH ?? null}
          />
          <ProviderKeyCard
            provider="GOOGLE_AI_STUDIO"
            title="Google AI Studio (Gemini)"
            description="Photoreal 3D stili için LLM'in ürettiği Three.js sahne kodu"
            record={byProvider.GOOGLE_AI_STUDIO ?? null}
          />
        </div>
      </section>

      <Panel as="section">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-dim">ElevenLabs ses ayarları</h2>
        <form action={saveElevenLabsOptionsAction} className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          <VoicePicker initial={String(elevenLabsConfig.voiceId ?? "")}/>
          <label className="text-xs text-text-dim">
            Model ID
            <input
              name="modelId"
              defaultValue={String(elevenLabsConfig.modelId ?? "eleven_turbo_v2_5")}
              className="mt-1 w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
          </label>
          <label className="text-xs text-text-dim">
            Hız
            <input
              type="number"
              step="0.05"
              min="0.5"
              max="2"
              name="speed"
              defaultValue={String(elevenLabsConfig.speed ?? 1)}
              className="mt-1 w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
          </label>
          <label className="text-xs text-text-dim">
            Stability
            <input
              type="number"
              step="0.05"
              min="0"
              max="1"
              name="stability"
              defaultValue={String(elevenLabsConfig.stability ?? 0.5)}
              className="mt-1 w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
          </label>
          <label className="text-xs text-text-dim">
            Similarity
            <input
              type="number"
              step="0.05"
              min="0"
              max="1"
              name="similarity"
              defaultValue={String(elevenLabsConfig.similarity ?? 0.75)}
              className="mt-1 w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
          </label>
          <label className="text-xs text-text-dim">
            Style exaggeration
            <input
              type="number"
              step="0.05"
              min="0"
              max="1"
              name="style"
              defaultValue={String(elevenLabsConfig.style ?? 0.3)}
              className="mt-1 w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
          </label>
          <div className="col-span-full">
            <button
              type="submit"
              className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground hover:opacity-90"
            >
              Ses ayarlarını kaydet
            </button>
          </div>
        </form>
      </Panel>

      <Panel as="section">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-dim">Model yapılandırması</h2>
        <p className="mt-1 text-xs text-text-dim">
          Her agent için kullanılacak OpenRouter model ID&apos;si ve isteğe bağlı yedek model.
        </p>
        <div className="mt-3 divide-y divide-border">
          {Object.entries(AGENT_ROLE_LABELS).map(([role, label]) => (
            <ModelConfigRow key={role} agentRole={role} label={label} record={byAgent[role] ?? null} />
          ))}
        </div>
      </Panel>

      <Panel as="section">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-dim">Altyapı</h2>
        <ul className="mt-3 divide-y divide-border">
          {infraStatus.map((item) => (
            <li key={item.name} className="flex items-center justify-between py-2 text-sm first:pt-0 last:pb-0">
              <span className="text-text">{item.name}</span>
              <span className={item.ok ? "text-success" : "text-text-dim"}>{item.detail}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
