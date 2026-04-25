import { fetchRawArticles, curateWithClaude } from "./lib/news.js";
import { saveDraftIssue } from "./lib/store.js";
import { sendEmail } from "./lib/email.js";
import { renderIssueEmail } from "./lib/templates.js";
import { signToken } from "./lib/tokens.js";
import { siteConfig, todayIso, newIssueId } from "./lib/site.js";

export default async (req) => {
  const site = siteConfig();
  const dateIso = todayIso();
  const id = newIssueId(dateIso);

  if (!site.editorEmail) {
    return new Response(JSON.stringify({ ok: false, error: "EDITOR_EMAIL not configured." }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  try {
    console.log(`[fetch-news] Building draft for ${dateIso}`);
    const articles = await fetchRawArticles({ hoursBack: 30 });
    console.log(`[fetch-news] ${articles.length} candidate articles after filter.`);

    const digest = await curateWithClaude(articles, {
      siteName: site.name,
      siteTitle: site.title,
      dateIso,
    });

    const issue = await saveDraftIssue({ id, ...digest, date: dateIso });

    if (!issue.stories || issue.stories.length === 0) {
      console.log("[fetch-news] No stories produced; skipping editor email.");
      return new Response(JSON.stringify({ ok: true, id, skipped: true, reason: "no-stories" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    const releaseToken = signToken({ id, action: "release" });
    const skipToken = signToken({ id, action: "skip" });
    const base = (site.url || "").replace(/\/$/, "");
    const releaseUrl = `${base}/api/release-newsletter?token=${encodeURIComponent(releaseToken)}`;
    const skipUrl = `${base}/api/release-newsletter?token=${encodeURIComponent(skipToken)}`;

    const html = renderIssueEmail({
      issue,
      site,
      isReview: true,
      releaseUrl,
      skipUrl,
    });

    await sendEmail({
      to: site.editorEmail,
      subject: `[Review] ${issue.title} — ${dateIso}`,
      html,
      tags: [{ name: "type", value: "review" }],
    });

    console.log(`[fetch-news] Review email sent for ${id}.`);
    return new Response(JSON.stringify({ ok: true, id, stories: issue.stories.length }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    console.error("[fetch-news] error:", err);
    return new Response(JSON.stringify({ ok: false, error: err.message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
};

export const config = {
  path: "/api/fetch-news",
  schedule: "0 10 * * *",
};
