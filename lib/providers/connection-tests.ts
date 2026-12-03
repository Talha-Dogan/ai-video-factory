export interface ConnectionTestResult {
  success: boolean;
  message: string;
}

async function tryFetch(input: string, init: RequestInit): Promise<Response> {
  return fetch(input, { ...init, signal: AbortSignal.timeout(10_000) });
}

export async function testOpenRouter(apiKey: string): Promise<ConnectionTestResult> {
  try {
    // /v1/models is public and ignores the key; /v1/key actually authenticates it.
    const res = await tryFetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return { success: false, message: `OpenRouter ${res.status}: ${await res.text()}` };
    return { success: true, message: "Bağlantı başarılı, anahtar doğrulandı." };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : "Bilinmeyen hata" };
  }
}

export async function testElevenLabs(apiKey: string): Promise<ConnectionTestResult> {
  try {
    const res = await tryFetch("https://api.elevenlabs.io/v1/user", {
      headers: { "xi-api-key": apiKey },
    });
    if (!res.ok) return { success: false, message: `ElevenLabs ${res.status}: ${await res.text()}` };
    return { success: true, message: "Bağlantı başarılı, hesap bilgisi alındı." };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : "Bilinmeyen hata" };
  }
}

export async function testYouTube(apiKey: string): Promise<ConnectionTestResult> {
  try {
    const url = `https://www.googleapis.com/youtube/v3/videos?part=id&chart=mostPopular&maxResults=1&key=${encodeURIComponent(apiKey)}`;
    const res = await tryFetch(url, {});
    if (!res.ok) return { success: false, message: `YouTube ${res.status}: ${await res.text()}` };
    return { success: true, message: "Bağlantı başarılı." };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : "Bilinmeyen hata" };
  }
}

export async function testWebSearch(apiKey: string): Promise<ConnectionTestResult> {
  try {
    const res = await tryFetch("https://api.search.brave.com/res/v1/web/search?q=test&count=1", {
      headers: { "X-Subscription-Token": apiKey, Accept: "application/json" },
    });
    if (!res.ok) return { success: false, message: `Brave Search ${res.status}: ${await res.text()}` };
    return { success: true, message: "Bağlantı başarılı." };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : "Bilinmeyen hata" };
  }
}

export async function testGoogleAiStudio(apiKey: string): Promise<ConnectionTestResult> {
  try {
    // ListModels is a cheap, no-generation call that still authenticates the key.
    const res = await tryFetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, {});
    if (!res.ok) return { success: false, message: `Google AI Studio ${res.status}: ${await res.text()}` };
    return { success: true, message: "Bağlantı başarılı, anahtar doğrulandı." };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : "Bilinmeyen hata" };
  }
}
