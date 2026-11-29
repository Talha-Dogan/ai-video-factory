import { request, type Source } from "./sources";

interface Video {
  id: string;
  snippet: { title: string; description: string; channelTitle: string; publishedAt: string; categoryId: string };
  statistics: { viewCount?: string; likeCount?: string; commentCount?: string };
}

export async function youtube(key: string, category: string, tracked: string[] = []): Promise<Source[]> {
  const api = (path: string, params: Record<string, string>) =>
    request("https://www.googleapis.com/youtube/v3/" + path + "?" + new URLSearchParams(params),
      { headers: { "X-Goog-Api-Key": key } });
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const search = await api("search", { part: "snippet", type: "video", q: category,
    publishedAfter: since, order: "viewCount", maxResults: "5" });
  const ids = new Set<string>(search.items.map((item: { id: { videoId: string } }) => item.id.videoId));
  tracked.forEach(url => { const id = new URL(url).searchParams.get("v"); if (id) ids.add(id); });
  const results: Source[] = [];
  const list = [...ids];
  for (let i = 0; i < list.length; i += 50) {
    const data = await api("videos", { part: "snippet,statistics", id: list.slice(i, i + 50).join(",") });
    for (const video of data.items as Video[]) {
      const { snippet, statistics } = video;
      results.push({ platform: "YOUTUBE", title: snippet.title, description: snippet.description.slice(0, 400),
        category, url: "https://www.youtube.com/watch?v=" + video.id, publisher: snippet.channelTitle,
        published: snippet.publishedAt, videoCategory: snippet.categoryId,
        views: statistics.viewCount ? Number(statistics.viewCount) : null,
        likes: statistics.likeCount ? Number(statistics.likeCount) : null,
        comments: statistics.commentCount ? Number(statistics.commentCount) : null });
    }
  }
  return results;
}
