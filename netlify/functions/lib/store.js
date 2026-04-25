import { getStore } from "@netlify/blobs";

export const subscribersStore = () => getStore({ name: "subscribers", consistency: "strong" });
export const issuesStore = () => getStore({ name: "issues", consistency: "strong" });
export const metaStore = () => getStore({ name: "meta", consistency: "strong" });

const SUB_INDEX_KEY = "__index__";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function emailKey(email) {
  return `sub/${encodeURIComponent(normalizeEmail(email))}`;
}

export async function addSubscriber({ email, firm, source }) {
  const store = subscribersStore();
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error("Email required.");

  const key = emailKey(normalized);
  const existing = await store.get(key, { type: "json" });
  const now = new Date().toISOString();

  const record = {
    email: normalized,
    firm: firm?.trim() || null,
    source: source || "unknown",
    status: existing?.status === "unsubscribed" ? "resubscribed" : existing ? "active" : "active",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    unsubscribedAt: null,
  };
  await store.setJSON(key, record);
  await updateIndex(store, normalized, "add");
  return { record, isNew: !existing };
}

export async function unsubscribe(email) {
  const store = subscribersStore();
  const normalized = normalizeEmail(email);
  const key = emailKey(normalized);
  const existing = await store.get(key, { type: "json" });
  if (!existing) return { ok: false, reason: "not-found" };
  const updated = {
    ...existing,
    status: "unsubscribed",
    unsubscribedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await store.setJSON(key, updated);
  await updateIndex(store, normalized, "remove");
  return { ok: true };
}

async function updateIndex(store, email, action) {
  const idx = (await store.get(SUB_INDEX_KEY, { type: "json" })) || { active: [] };
  const set = new Set(idx.active || []);
  if (action === "add") set.add(email);
  if (action === "remove") set.delete(email);
  await store.setJSON(SUB_INDEX_KEY, { active: [...set] });
}

export async function listActiveSubscribers() {
  const store = subscribersStore();
  const idx = (await store.get(SUB_INDEX_KEY, { type: "json" })) || { active: [] };
  const emails = idx.active || [];
  const records = await Promise.all(
    emails.map((e) => store.get(emailKey(e), { type: "json" }))
  );
  return records.filter((r) => r && r.status !== "unsubscribed");
}

export async function countSubscribers() {
  const idx = (await subscribersStore().get(SUB_INDEX_KEY, { type: "json" })) || { active: [] };
  return (idx.active || []).length;
}

/* -------- Issues -------- */

const ISSUE_INDEX_KEY = "__index__";

function issueKey(id) {
  return `issue/${id}`;
}

export async function saveDraftIssue(issue) {
  const store = issuesStore();
  const id = issue.id;
  if (!id) throw new Error("Issue id required.");
  const record = {
    ...issue,
    status: "draft",
    createdAt: issue.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await store.setJSON(issueKey(id), record);
  await updateIssueIndex(store, record);
  return record;
}

export async function markIssuePublished(id) {
  return await setIssueStatus(id, "published", { publishedAt: new Date().toISOString() });
}

export async function setIssueStatus(id, status, extra = {}) {
  const store = issuesStore();
  const issue = await store.get(issueKey(id), { type: "json" });
  if (!issue) throw new Error("Issue not found.");
  const updated = {
    ...issue,
    ...extra,
    status,
    updatedAt: new Date().toISOString(),
  };
  await store.setJSON(issueKey(id), updated);
  await updateIssueIndex(store, updated);
  return updated;
}

export async function getIssue(id) {
  return await issuesStore().get(issueKey(id), { type: "json" });
}

async function updateIssueIndex(store, record) {
  const idx = (await store.get(ISSUE_INDEX_KEY, { type: "json" })) || { issues: [] };
  const existing = idx.issues || [];
  const filtered = existing.filter((i) => i.id !== record.id);
  filtered.push({
    id: record.id,
    date: record.date,
    title: record.title,
    lede: record.lede,
    status: record.status,
    publishedAt: record.publishedAt || null,
    storyCount: (record.stories || []).length,
  });
  filtered.sort((a, b) => (a.date < b.date ? 1 : -1));
  await store.setJSON(ISSUE_INDEX_KEY, { issues: filtered });
}

export async function listPublishedIssues({ limit = 30 } = {}) {
  const store = issuesStore();
  const idx = (await store.get(ISSUE_INDEX_KEY, { type: "json" })) || { issues: [] };
  return (idx.issues || [])
    .filter((i) => i.status === "published")
    .slice(0, limit);
}

export async function getLatestPublished() {
  const list = await listPublishedIssues({ limit: 1 });
  if (list.length === 0) return null;
  return await getIssue(list[0].id);
}

export async function issueStats() {
  const store = issuesStore();
  const idx = (await store.get(ISSUE_INDEX_KEY, { type: "json" })) || { issues: [] };
  const published = (idx.issues || []).filter((i) => i.status === "published");
  const stories = published.reduce((a, i) => a + (i.storyCount || 0), 0);
  return { issues: published.length, stories };
}
