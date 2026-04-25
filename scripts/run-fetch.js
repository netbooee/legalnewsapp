// Manually trigger today's draft fetch + editor email.
// Usage: SITE_URL=https://your-site.netlify.app node scripts/run-fetch.js
const url = `${(process.env.SITE_URL || "").replace(/\/$/, "")}/api/fetch-news`;
const res = await fetch(url, { method: "POST" });
console.log(res.status, await res.text());
