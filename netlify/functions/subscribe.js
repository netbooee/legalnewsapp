import { addSubscriber } from "./lib/store.js";
import { sendEmail } from "./lib/email.js";
import { renderWelcomeEmail } from "./lib/templates.js";
import { siteConfig, unsubscribeUrl } from "./lib/site.js";

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON body." });
  }

  const email = String(body.email || "").trim();
  const firm = body.firm ? String(body.firm).trim() : null;
  const source = body.source ? String(body.source).slice(0, 64) : "homepage";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(400, { error: "Please enter a valid email address." });
  }

  try {
    const { record, isNew } = await addSubscriber({ email, firm, source });
    const site = siteConfig();

    if (isNew && process.env.RESEND_API_KEY && process.env.FROM_EMAIL) {
      try {
        await sendEmail({
          to: record.email,
          subject: `Welcome to ${site.name}'s daily AI + law brief`,
          html: renderWelcomeEmail({
            site,
            unsubscribeUrl: unsubscribeUrl(site.url, record.email),
          }),
          tags: [{ name: "type", value: "welcome" }],
        });
      } catch (err) {
        console.warn("[subscribe] welcome email failed:", err.message);
      }
    }

    return json(200, {
      ok: true,
      isNew,
      message: isNew
        ? "You're on the list. Watch your inbox tomorrow morning."
        : "You're already subscribed — see you in the morning.",
    });
  } catch (err) {
    console.error("[subscribe] error:", err);
    return json(500, { error: "Subscription failed. Please try again." });
  }
};

export const config = { path: "/api/subscribe" };
