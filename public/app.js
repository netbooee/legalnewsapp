const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

document.getElementById("year").textContent = new Date().getFullYear();

async function loadLatest() {
  try {
    const res = await fetch("/api/latest-news");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    applySiteConfig(data.site);
    renderTodayIssue(data.latest);
    renderArchive(data.archive);
    renderStats(data.stats);
  } catch (err) {
    console.error(err);
    renderTodayIssue(null);
    renderArchive([]);
  }
}

function applySiteConfig(site) {
  if (!site) return;
  if (site.name) {
    $$("[data-site-name]").forEach((el) => (el.textContent = site.name));
    document.title = `${site.name} — AI news for law firms`;
  }
  if (site.title) {
    $$("[data-site-title]").forEach((el) => (el.textContent = site.title));
  }
  if (site.tagline) {
    $$("[data-site-tagline]").forEach((el) => (el.textContent = site.tagline));
  }
}

function renderStats(stats) {
  if (!stats) return;
  const issues = document.getElementById("stat-issues");
  const stories = document.getElementById("stat-stories");
  if (issues) issues.textContent = String(stats.issues ?? 0);
  if (stories) stories.textContent = String(stats.stories ?? 0);
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function renderTodayIssue(issue) {
  const card = document.getElementById("today-issue");
  const dateEl = document.getElementById("today-date");
  if (!issue) {
    card.innerHTML = `
      <div class="empty-state">
        <strong>No issue released yet.</strong>
        Subscribe below — the first brief lands in your inbox as soon as it's published.
      </div>`;
    dateEl.textContent = "";
    return;
  }
  dateEl.textContent = formatDate(issue.date);
  const stories = (issue.stories || [])
    .map((s, i) => {
      const tag = s.category ? `<span class="tag">${escapeHtml(s.category)}</span>` : "";
      const source = s.sourceName ? escapeHtml(s.sourceName) : "";
      const link = s.url
        ? `<a href="${encodeURI(s.url)}" target="_blank" rel="noopener">Read source →</a>`
        : "";
      const so = s.soWhat ? `<div class="story-sowhat"><strong>So what:</strong> ${escapeHtml(s.soWhat)}</div>` : "";
      return `
        <li class="story">
          <div class="story-num">${String(i + 1).padStart(2, "0")}</div>
          <div class="story-body">
            <h3>${escapeHtml(s.title)}</h3>
            <p>${escapeHtml(s.summary || "")}</p>
            ${so}
            <div class="story-meta">${tag}${source ? `<span>${source}</span>` : ""}${link}</div>
          </div>
        </li>`;
    })
    .join("");

  card.innerHTML = `
    <h3 class="issue-title">${escapeHtml(issue.title || "Today's AI + law brief")}</h3>
    ${issue.lede ? `<p class="issue-lede">${escapeHtml(issue.lede)}</p>` : ""}
    <ul class="story-list">${stories || ""}</ul>
  `;
}

function renderArchive(items) {
  const el = document.getElementById("archive-list");
  if (!items || items.length === 0) {
    el.innerHTML = `<div class="empty-state">The archive starts building once the first issue publishes.</div>`;
    return;
  }
  el.innerHTML = items
    .map(
      (it) => `
      <a class="archive-item" href="#today" data-id="${escapeHtml(it.id)}">
        <div class="archive-date">${formatDate(it.date)}</div>
        <div class="archive-title">${escapeHtml(it.title || "Daily brief")}</div>
        <p class="archive-summary">${escapeHtml(it.lede || "")}</p>
      </a>`
    )
    .join("");
}

function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Subscribe form
const form = document.getElementById("subscribe-form");
const msg = document.getElementById("subscribe-msg");

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = form.email.value.trim();
  const firm = form.firm.value.trim();
  msg.className = "form-msg";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    msg.textContent = "Please enter a valid email.";
    msg.classList.add("error");
    return;
  }
  const btn = form.querySelector("button[type=submit]");
  const prev = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Subscribing…";
  try {
    const res = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, firm, source: "homepage" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    msg.textContent = data.message || "You're on the list. Check your inbox tomorrow morning.";
    msg.classList.add("success");
    form.reset();
  } catch (err) {
    msg.textContent = err.message || "Something went wrong. Please try again.";
    msg.classList.add("error");
  } finally {
    btn.disabled = false;
    btn.textContent = prev;
  }
});

loadLatest();
