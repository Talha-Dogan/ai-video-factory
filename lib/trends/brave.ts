import { request, type Source } from "./sources";

type Hit = { title: string; url: string; description?: string; page_age?: string };

export async function brave(key: string, category: string): Promise<Source[]> {
  const params = new URLSearchParams({ q: category + " discovery", count: "4", freshness: "pw", text_decorations: "false" });
  const data = await request("https://api.search.brave.com/res/v1/web/search?" + params,
    { headers: { "X-Subscription-Token": key, Accept: "application/json" } });
  return ((data.web?.results ?? []) as Hit[]).filter(hit => /^https?:\/\//i.test(hit.url)).map(hit => ({
    platform: "WEB_SEARCH", title: hit.title, url: hit.url, publisher: new URL(hit.url).hostname, category,
    description: (hit.description ?? "").slice(0, 400), published: hit.page_age ?? null,
    views: null, likes: null, comments: null, videoCategory: null,
  }));
}
