# Tony Martinez — Daily AI brief for law firms

A mobile-friendly, Apple-styled site + newsletter system. Every morning a
scheduled function pulls fresh AI-and-law stories, an LLM editor curates them
into a daily brief, and a review email lands in **your** inbox with a
**Release to subscribers** button. One click sends it to the lead list.

- **Frontend:** static HTML/CSS/JS in `public/` (no build step).
- **Backend:** Netlify Functions in `netlify/functions/`.
- **Storage:** Netlify Blobs (subscribers, draft and published issues).
- **Email:** Resend.
- **AI curation:** Anthropic Claude (optional — falls back to raw RSS if no key).
- **News sources:** RSS feeds (configurable), filtered for AI + law relevance.

---

## Quick start

```bash
npm install
cp .env.example .env   # fill in the values
npx netlify dev        # runs site + functions on http://localhost:8888
```

Deploy:

```bash
npx netlify init       # one-time, links the repo to a Netlify site
npx netlify deploy --prod
```

---

## Required environment variables (set in Netlify → Site settings → Environment)

| Var | Purpose |
| --- | --- |
| `SITE_NAME` | Display name. Defaults to `Tony Martinez`. |
| `SITE_TITLE` | Subtitle. Defaults to `Director of Program Management`. |
| `SITE_TAGLINE` | Hero tagline shown on the site. |
| `SITE_URL` | Public site URL, e.g. `https://yoursite.netlify.app`. Used in emails. |
| `EDITOR_EMAIL` | Where the daily review email goes (your address). |
| `RESEND_API_KEY` | Resend API key for sending email. |
| `FROM_EMAIL` | Verified sender, e.g. `Tony Martinez <news@yourdomain.com>`. |
| `REPLY_TO_EMAIL` | Optional reply-to. |
| `RELEASE_SECRET` | Random 32+ char string. Generate with `openssl rand -hex 32`. Used to sign the "Release" buttons in the review email. |
| `ANTHROPIC_API_KEY` | Optional. If set, Claude curates the digest. |
| `RSS_FEEDS` | Optional. Comma-separated RSS URLs to override defaults. |

---

## How it works

1. **`fetch-news`** runs daily at **10:00 UTC** (configured in `netlify.toml`).
   - Pulls articles from the RSS feeds in `RSS_FEEDS`.
   - Filters for AI + legal relevance.
   - If `ANTHROPIC_API_KEY` is set, Claude (`claude-sonnet-4-6`) ranks the top
     5–7 stories and writes summaries, "so what" notes, and tags.
   - Stores the result as a **draft** issue in Netlify Blobs.
   - Emails the draft to `EDITOR_EMAIL` with two signed buttons:
     **Release to subscribers** and **Skip today**.

2. **`release-newsletter`** is the endpoint behind the email buttons.
   - Verifies the HMAC-signed token (3-day TTL).
   - On **release**: pulls every active subscriber from the lead list, sends
     each one the issue (batched), and marks the issue as **published**.
   - On **skip**: marks the issue as `skipped` (it never appears on the site
     and never goes to subscribers).

3. **`subscribe`** handles the homepage form. Stores the subscriber in
   Netlify Blobs, sends a welcome email, and updates the active index.

4. **`unsubscribe`** is the one-click link in every newsletter (also wired to
   `List-Unsubscribe` headers for inbox providers).

5. **`latest-news`** is what the site fetches to render today's brief, the
   archive, and the live counters.

---

## The lead list

Subscribers live in the `subscribers` Netlify Blob store. Each record:

```json
{
  "email": "person@firm.com",
  "firm": "Optional firm name",
  "source": "homepage",
  "status": "active",
  "createdAt": "2026-...",
  "updatedAt": "2026-...",
  "unsubscribedAt": null
}
```

You can browse / export the list any time:

```bash
# CSV export of every active subscriber
npx netlify blobs:list subscribers
npx netlify blobs:get subscribers __index__
```

Or build a tiny admin route later — the data model is plain JSON.

---

## Customizing the brand

- **Name / title / tagline:** edit env vars (`SITE_NAME`, `SITE_TITLE`,
  `SITE_TAGLINE`). They flow to both the site and the emails.
- **Logo / favicon:** swap `public/assets/favicon.svg`.
- **Colors:** `public/styles.css` `:root` block.
- **Newsletter look:** `netlify/functions/lib/templates.js`.

---

## Manual triggers (for testing)

```bash
# Trigger today's draft + editor preview email immediately:
curl -X POST https://yoursite.netlify.app/api/fetch-news
```

Or, locally with `netlify dev` running:

```bash
curl -X POST http://localhost:8888/api/fetch-news
```

---

## Notes

- The scheduled function uses the `schedule` field in `netlify.toml` and the
  `config.schedule` export. Adjust the cron to your time zone.
- If both `RESEND_API_KEY` and `FROM_EMAIL` are unset, the welcome and review
  emails are skipped silently — useful for local dev.
- All HTML inputs are escaped before render. Tokens are HMAC-signed with
  `RELEASE_SECRET` and expire after 72 hours.
