function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(iso) {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

const COLORS = {
  ink: "#0f0b24",
  ink2: "#2a2748",
  ink3: "#5d5a7a",
  muted: "#8a87a6",
  bg: "#fbfaff",
  surface: "#ffffff",
  surface2: "#f5f3ff",
  line: "#e7e3f3",
  brand1: "#5b8cff",
  brand2: "#b06bff",
  brand3: "#ff6bcb",
};

function gradientHeader() {
  return `<div style="height:6px;background:linear-gradient(120deg,${COLORS.brand1} 0%,${COLORS.brand2} 50%,${COLORS.brand3} 100%);border-radius:6px 6px 0 0;"></div>`;
}

function brandHead({ siteName, siteTitle }) {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
      <tr>
        <td style="vertical-align:middle;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;letter-spacing:-0.01em;color:${COLORS.ink};">
            ${escapeHtml(siteName)}
          </div>
          <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${COLORS.muted};margin-top:2px;">
            ${escapeHtml(siteTitle)}
          </div>
        </td>
      </tr>
    </table>`;
}

function storyHtml(story, index) {
  const num = String(index + 1).padStart(2, "0");
  const tag = story.category
    ? `<span style="display:inline-block;background:#eef2ff;color:#2b5cff;font-size:11px;font-weight:600;border-radius:999px;padding:2px 10px;margin-right:6px;">${escapeHtml(story.category)}</span>`
    : "";
  const source = story.sourceName ? `<span style="color:${COLORS.muted};font-size:12px;">${escapeHtml(story.sourceName)}</span>` : "";
  const link = story.url
    ? `<a href="${encodeURI(story.url)}" style="color:#2b5cff;font-size:12px;font-weight:600;text-decoration:none;">Read source &rarr;</a>`
    : "";
  const so = story.soWhat
    ? `<div style="margin-top:10px;padding:10px 12px;background:#fff;border:1px solid ${COLORS.line};border-left:3px solid ${COLORS.brand2};border-radius:8px;font-size:13px;color:${COLORS.ink3};">
        <strong style="color:${COLORS.ink2};">So what:</strong> ${escapeHtml(story.soWhat)}
      </div>`
    : "";
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;background:${COLORS.surface2};border:1px solid ${COLORS.line};border-radius:14px;">
      <tr>
        <td style="padding:18px;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:14px;color:${COLORS.brand2};letter-spacing:0.04em;margin-bottom:6px;">${num}</div>
          <div style="font-size:17px;font-weight:600;color:${COLORS.ink};line-height:1.3;margin-bottom:6px;">
            ${escapeHtml(story.title || "")}
          </div>
          <div style="font-size:14px;color:${COLORS.ink2};line-height:1.55;margin-bottom:10px;">
            ${escapeHtml(story.summary || "")}
          </div>
          ${so}
          <div style="margin-top:12px;display:block;">
            ${tag}${source ? source + ' &nbsp;&middot;&nbsp; ' : ""}${link}
          </div>
        </td>
      </tr>
    </table>`;
}

function shellEmail({ title, preheader, contentHtml, footerHtml }) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:${COLORS.bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${COLORS.ink};">
    <span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;font-size:1px;line-height:1px;mso-hide:all;">${escapeHtml(preheader || "")}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.bg};">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:${COLORS.surface};border:1px solid ${COLORS.line};border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(91,140,255,0.08);">
            <tr><td style="padding:0 24px;">${gradientHeader()}</td></tr>
            <tr>
              <td style="padding:26px 28px 28px;">
                ${contentHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px 26px;border-top:1px solid ${COLORS.line};font-size:12px;color:${COLORS.muted};line-height:1.6;">
                ${footerHtml || ""}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function renderIssueEmail({ issue, site, unsubscribeUrl, isReview, releaseUrl, skipUrl }) {
  const head = brandHead(site);
  const dateStr = formatDate(issue.date);

  const reviewBanner = isReview
    ? `<div style="background:linear-gradient(120deg,${COLORS.brand1},${COLORS.brand2});color:#fff;border-radius:14px;padding:18px 20px;margin-bottom:20px;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;">Editor preview &middot; not yet sent to subscribers</div>
        <div style="font-size:18px;font-weight:600;margin-top:6px;line-height:1.3;">Review today's brief, then release it to your list.</div>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px;">
          <tr>
            <td style="padding-right:8px;">
              <a href="${encodeURI(releaseUrl)}" style="display:inline-block;background:#fff;color:${COLORS.ink};font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px;text-decoration:none;">Release to subscribers &rarr;</a>
            </td>
            <td>
              <a href="${encodeURI(skipUrl)}" style="display:inline-block;color:#fff;font-weight:500;font-size:13px;padding:12px 14px;text-decoration:none;opacity:0.9;">Skip today</a>
            </td>
          </tr>
        </table>
      </div>`
    : "";

  const stories = (issue.stories || []).map((s, i) => storyHtml(s, i)).join("");

  const content = `
    ${head}
    ${reviewBanner}
    <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:${COLORS.muted};">${escapeHtml(dateStr)}</div>
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;letter-spacing:-0.02em;color:${COLORS.ink};margin:6px 0 8px;line-height:1.15;">
      ${escapeHtml(issue.title || "Today's AI + law brief")}
    </h1>
    ${issue.lede ? `<p style="font-size:16px;color:${COLORS.ink2};margin:0 0 22px;line-height:1.55;">${escapeHtml(issue.lede)}</p>` : ""}
    ${stories}
    ${
      issue.closing
        ? `<div style="margin-top:18px;padding:16px 18px;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;font-size:14px;color:#7c2d12;">
            ${escapeHtml(issue.closing)}
          </div>`
        : ""
    }
    <div style="margin-top:22px;font-size:13px;color:${COLORS.ink3};">
      &mdash; ${escapeHtml(site.name)}<br/>
      <span style="color:${COLORS.muted};">${escapeHtml(site.title)}</span>
    </div>
  `;

  const footer = isReview
    ? `This is a private editor preview sent only to you. Use the buttons above to release or skip today's issue.`
    : `You're receiving this because you subscribed at <a href="${encodeURI(site.url || "#")}" style="color:${COLORS.muted};">${escapeHtml((site.url || "").replace(/^https?:\/\//, ""))}</a>.<br/>
       <a href="${encodeURI(unsubscribeUrl || "#")}" style="color:${COLORS.muted};">Unsubscribe</a> &middot; ${escapeHtml(site.name)}, ${escapeHtml(site.title)}`;

  return shellEmail({
    title: issue.title || "Daily AI + law brief",
    preheader: issue.lede || "Today's AI news for law firms.",
    contentHtml: content,
    footerHtml: footer,
  });
}

export function renderWelcomeEmail({ site, unsubscribeUrl }) {
  const content = `
    ${brandHead(site)}
    <h1 style="font-family:Georgia,serif;font-size:26px;font-weight:700;letter-spacing:-0.02em;margin:0 0 10px;line-height:1.2;color:${COLORS.ink};">
      You're on the list.
    </h1>
    <p style="font-size:15px;color:${COLORS.ink2};margin:0 0 14px;line-height:1.6;">
      Tomorrow morning, you'll get the first brief: a tight, opinionated read on how AI is changing the practice of law &mdash; written for partners, COOs, and program leaders.
    </p>
    <p style="font-size:15px;color:${COLORS.ink2};margin:0 0 18px;line-height:1.6;">
      No fluff. No vendor pitches. Just the signal.
    </p>
    <div style="margin-top:18px;font-size:13px;color:${COLORS.ink3};">
      &mdash; ${escapeHtml(site.name)}<br/>
      <span style="color:${COLORS.muted};">${escapeHtml(site.title)}</span>
    </div>`;
  const footer = `You can <a href="${encodeURI(unsubscribeUrl || "#")}" style="color:${COLORS.muted};">unsubscribe</a> at any time.`;
  return shellEmail({
    title: `Welcome &mdash; ${site.name}`,
    preheader: "Your first brief lands tomorrow morning.",
    contentHtml: content,
    footerHtml: footer,
  });
}

export function renderReleaseConfirmation({ site, count }) {
  return `<!doctype html><html><body style="font-family:-apple-system,sans-serif;background:${COLORS.bg};padding:40px;">
    <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid ${COLORS.line};border-radius:16px;padding:32px;text-align:center;box-shadow:0 8px 30px rgba(91,140,255,0.08);">
      <div style="height:6px;background:linear-gradient(120deg,${COLORS.brand1},${COLORS.brand2},${COLORS.brand3});border-radius:6px;margin-bottom:24px;"></div>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 8px;color:${COLORS.ink};">Released.</h1>
      <p style="font-size:15px;color:${COLORS.ink2};">Today's brief just went out to <strong>${count}</strong> subscriber${count === 1 ? "" : "s"}.</p>
      <p style="font-size:13px;color:${COLORS.muted};margin-top:24px;">&mdash; ${escapeHtml(site.name)}</p>
    </div>
  </body></html>`;
}

export function renderSimplePage({ title, message }) {
  return `<!doctype html><html><body style="font-family:-apple-system,sans-serif;background:${COLORS.bg};padding:40px;">
    <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid ${COLORS.line};border-radius:16px;padding:32px;text-align:center;box-shadow:0 8px 30px rgba(91,140,255,0.08);">
      <div style="height:6px;background:linear-gradient(120deg,${COLORS.brand1},${COLORS.brand2},${COLORS.brand3});border-radius:6px;margin-bottom:24px;"></div>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 8px;color:${COLORS.ink};">${escapeHtml(title)}</h1>
      <p style="font-size:15px;color:${COLORS.ink2};">${escapeHtml(message)}</p>
      <p style="margin-top:24px;"><a href="/" style="color:#2b5cff;font-weight:600;text-decoration:none;">&larr; Back to the site</a></p>
    </div>
  </body></html>`;
}
