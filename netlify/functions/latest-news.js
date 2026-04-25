import { getLatestPublished, listPublishedIssues, issueStats } from "./lib/store.js";
import { siteConfig } from "./lib/site.js";

export default async () => {
  const site = siteConfig();
  try {
    const [latest, archive, stats] = await Promise.all([
      getLatestPublished(),
      listPublishedIssues({ limit: 12 }),
      issueStats(),
    ]);
    return new Response(
      JSON.stringify({
        site: { name: site.name, title: site.title, tagline: site.tagline, url: site.url },
        latest,
        archive: archive.filter((i) => !latest || i.id !== latest.id).slice(0, 9),
        stats,
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json",
          "cache-control": "public, max-age=60, stale-while-revalidate=600",
        },
      }
    );
  } catch (err) {
    console.error("[latest-news] error:", err);
    return new Response(
      JSON.stringify({ site, latest: null, archive: [], stats: { issues: 0, stories: 0 } }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
};

export const config = { path: "/api/latest-news" };
