import Parser from "rss-parser";
import Anthropic from "@anthropic-ai/sdk";

const DEFAULT_FEEDS = [
  // Sensible defaults; override with the RSS_FEEDS env var (comma separated).
  "https://www.artificiallawyer.com/feed/",
  "https://www.law.com/legaltechnews/feed/",
  "https://abovethelaw.com/feed/",
  "https://www.lawnext.com/feed",
];

function feeds() {
  const raw = process.env.RSS_FEEDS;
  if (!raw || !raw.trim()) return DEFAULT_FEEDS;
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function within(hours, dateStr) {
  if (!dateStr) return true;
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return true;
  return Date.now() - t <= hours * 60 * 60 * 1000;
}

function looksRelevant(text) {
  const t = (text || "").toLowerCase();
  if (!t) return false;
  const aiTerms = ["ai", "a.i.", "artificial intelligence", "genai", "llm", "machine learning", "copilot", "chatgpt", "claude", "gemini", "harvey", "agent"];
  const legalTerms = ["law", "legal", "firm", "attorney", "lawyer", "counsel", "court", "litigation", "compliance", "regulator", "bar association", "judge"];
  const hasAi = aiTerms.some((w) => t.includes(w));
  const hasLegal = legalTerms.some((w) => t.includes(w));
  return hasAi && hasLegal;
}

function dedupe(items) {
  const seen = new Set();
  const out = [];
  for (const it of items) {
    const key = (it.url || it.title || "").trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}

function snippet(text, n = 600) {
  if (!text) return "";
  const stripped = String(text).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return stripped.length > n ? stripped.slice(0, n).trim() + "…" : stripped;
}

export async function fetchRawArticles({ hoursBack = 36, perFeed = 12 } = {}) {
  const parser = new Parser({ timeout: 12000, headers: { "User-Agent": "Tony Martinez Legal News Aggregator/1.0" } });
  const urls = feeds();
  const results = [];
  await Promise.all(
    urls.map(async (u) => {
      try {
        const feed = await parser.parseURL(u);
        const items = (feed.items || []).slice(0, perFeed).map((it) => ({
          title: (it.title || "").trim(),
          url: (it.link || "").trim(),
          publishedAt: it.isoDate || it.pubDate || null,
          sourceName: feed.title || new URL(u).hostname,
          snippet: snippet(it.contentSnippet || it.content || it.summary, 600),
        }));
        results.push(...items);
      } catch (err) {
        console.warn(`[news] feed failed: ${u} — ${err.message}`);
      }
    })
  );
  let filtered = dedupe(results)
    .filter((a) => within(hoursBack, a.publishedAt))
    .filter((a) => looksRelevant(`${a.title} ${a.snippet}`));
  filtered.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  return filtered.slice(0, 30);
}

function fallbackDigest(articles, dateIso) {
  const top = articles.slice(0, 7);
  return {
    title: "AI in Legal — what changed in the last 24 hours",
    lede: `Today's most important AI developments for law firms, ranked by likely impact on operations and client work.`,
    closing: null,
    stories: top.map((a) => ({
      title: a.title,
      summary: a.snippet || "",
      soWhat: null,
      category: null,
      url: a.url,
      sourceName: a.sourceName,
    })),
    date: dateIso,
  };
}

export async function curateWithClaude(articles, { siteName, siteTitle, dateIso }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return fallbackDigest(articles, dateIso);
  if (!articles || articles.length === 0) {
    return {
      title: "Quiet day on the wire",
      lede: "No fresh AI + law signal in the last 24 hours that meets the bar. We'll skip today rather than waste your inbox.",
      closing: null,
      stories: [],
      date: dateIso,
    };
  }

  const client = new Anthropic({ apiKey });

  const articlesForPrompt = articles.slice(0, 25).map((a, i) => ({
    id: i + 1,
    title: a.title,
    source: a.sourceName,
    url: a.url,
    publishedAt: a.publishedAt,
    snippet: a.snippet,
  }));

  const system = `You are the editor of a daily AI-and-law brief written by ${siteName}, ${siteTitle}.
Your audience: managing partners, COOs, directors of legal ops, and program leaders at U.S. law firms.
Voice: tight, opinionated, useful. No hype. No vendor pitches. Plain English, short sentences. Treat the reader like a smart, busy operator.`;

  const user = `Today is ${dateIso}.
From the article candidates below, build today's daily brief.

Rules:
- Pick the 5 to 7 most important stories for law firm leaders. Skip filler.
- Rank by likely operational or strategic impact on a law firm.
- For each story, write a 2-3 sentence "summary" that says what actually happened (no marketing language).
- For each story, write a one-sentence "soWhat" focused on the implication for a law firm (operations, risk, talent, client work, billing, or competitive position).
- Tag each story with one short "category" (examples: "Vendor", "Regulation", "Litigation", "Operations", "Talent", "Security", "Adoption").
- Preserve the original "url" and "sourceName".
- Write a 1-sentence "lede" for the whole issue and a punchy "title" (max 10 words).
- Optional "closing": one short paragraph with the editor's take of the day. Skip if nothing worth saying.

Return ONLY valid JSON matching this schema, no commentary, no markdown fences:
{
  "title": string,
  "lede": string,
  "closing": string | null,
  "stories": [
    { "title": string, "summary": string, "soWhat": string, "category": string, "url": string, "sourceName": string }
  ]
}

Article candidates:
${JSON.stringify(articlesForPrompt, null, 2)}`;

  try {
    const res = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4000,
      system,
      messages: [{ role: "user", content: user }],
    });
    const text = res.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    const json = extractJson(text);
    if (!json || !Array.isArray(json.stories)) {
      console.warn("[news] Claude response did not contain valid JSON; using fallback.");
      return fallbackDigest(articles, dateIso);
    }
    return { ...json, date: dateIso };
  } catch (err) {
    console.warn(`[news] Claude curation failed: ${err.message}`);
    return fallbackDigest(articles, dateIso);
  }
}

function extractJson(text) {
  if (!text) return null;
  let s = text.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  }
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    return null;
  }
}
