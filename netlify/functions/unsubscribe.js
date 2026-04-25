import { unsubscribe } from "./lib/store.js";
import { renderSimplePage } from "./lib/templates.js";

const html = (status, markup) =>
  new Response(markup, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });

export default async (req) => {
  const url = new URL(req.url);
  let email = url.searchParams.get("email");

  if (!email && req.method === "POST") {
    try {
      const body = await req.json();
      email = body.email;
    } catch {}
  }

  if (!email) {
    return html(400, renderSimplePage({ title: "Missing email", message: "We couldn't read which subscription to remove." }));
  }

  try {
    const result = await unsubscribe(email);
    if (!result.ok) {
      return html(200, renderSimplePage({ title: "Already removed", message: "That address isn't on the list." }));
    }
    return html(200, renderSimplePage({ title: "Unsubscribed.", message: "You won't receive any more issues. You're welcome back anytime." }));
  } catch (err) {
    console.error("[unsubscribe] error:", err);
    return html(500, renderSimplePage({ title: "Something went wrong", message: "We hit an error. Try the link again or email the editor." }));
  }
};

export const config = { path: "/api/unsubscribe" };
