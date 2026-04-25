export function siteConfig() {
  return {
    name: process.env.SITE_NAME || "Tony Martinez",
    title: process.env.SITE_TITLE || "Director of Program Management",
    tagline:
      process.env.SITE_TAGLINE ||
      "Signal over noise — daily AI intelligence for the modern law firm.",
    url: process.env.SITE_URL || "",
    editorEmail: process.env.EDITOR_EMAIL || "",
  };
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function newIssueId(dateIso) {
  return `${dateIso}-${Math.random().toString(36).slice(2, 8)}`;
}

export function unsubscribeUrl(siteUrl, email) {
  const base = (siteUrl || "").replace(/\/$/, "");
  return `${base}/api/unsubscribe?email=${encodeURIComponent(email)}`;
}
