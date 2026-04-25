import { getIssue, markIssuePublished, setIssueStatus, listActiveSubscribers } from "./lib/store.js";
import { sendBatch, sendEmail } from "./lib/email.js";
import { renderIssueEmail, renderReleaseConfirmation, renderSimplePage } from "./lib/templates.js";
import { verifyToken } from "./lib/tokens.js";
import { siteConfig, unsubscribeUrl } from "./lib/site.js";

const html = (status, markup) =>
  new Response(markup, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });

export default async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  const verdict = verifyToken(token);
  if (!verdict.ok) {
    return html(401, renderSimplePage({
      title: "Link expired or invalid",
      message: "This release link is no longer valid. Open the latest review email and try again.",
    }));
  }
  const { id, action } = verdict.payload;
  const site = siteConfig();

  let issue;
  try {
    issue = await getIssue(id);
  } catch (err) {
    console.error("[release] failed to load issue:", err);
    return html(500, renderSimplePage({ title: "Couldn't load issue", message: "Try again in a minute." }));
  }
  if (!issue) {
    return html(404, renderSimplePage({ title: "Issue not found", message: "We couldn't find that draft." }));
  }
  if (issue.status === "published") {
    return html(200, renderSimplePage({
      title: "Already released",
      message: "This issue has already been sent to your subscribers.",
    }));
  }

  if (action === "skip") {
    await setIssueStatus(id, "skipped");
    return html(200, renderSimplePage({
      title: "Skipped today.",
      message: "No issue went out. The next draft will land in your inbox tomorrow morning.",
    }));
  }

  if (action !== "release") {
    return html(400, renderSimplePage({ title: "Unknown action", message: "We didn't recognize that command." }));
  }

  let subscribers = [];
  try {
    subscribers = await listActiveSubscribers();
  } catch (err) {
    console.error("[release] failed to load subscribers:", err);
    return html(500, renderSimplePage({ title: "Couldn't load subscribers", message: err.message }));
  }

  if (subscribers.length === 0) {
    await markIssuePublished(id);
    return html(200, renderSimplePage({
      title: "Released, but no subscribers yet.",
      message: "Marked as published. Once people subscribe, future releases will email them automatically.",
    }));
  }

  const subject = `${issue.title} — ${issue.date}`;
  const sendErrors = [];
  const batchSize = 50;
  for (let i = 0; i < subscribers.length; i += batchSize) {
    const slice = subscribers.slice(i, i + batchSize);
    const messages = slice.map((s) => ({
      to: s.email,
      subject,
      html: renderIssueEmail({
        issue,
        site,
        isReview: false,
        unsubscribeUrl: unsubscribeUrl(site.url, s.email),
      }),
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl(site.url, s.email)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }));
    try {
      await sendBatch(messages);
    } catch (err) {
      console.error("[release] batch send failed:", err);
      sendErrors.push(err.message);
      for (const m of messages) {
        try {
          await sendEmail(m);
        } catch (innerErr) {
          sendErrors.push(`${m.to}: ${innerErr.message}`);
        }
      }
    }
  }

  await markIssuePublished(id);

  if (sendErrors.length > 0) {
    console.warn(`[release] completed with ${sendErrors.length} errors.`);
  }

  return html(200, renderReleaseConfirmation({ site, count: subscribers.length }));
};

export const config = { path: "/api/release-newsletter" };
