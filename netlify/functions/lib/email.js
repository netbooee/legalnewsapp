import { Resend } from "resend";

function client() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set.");
  return new Resend(key);
}

function fromAddress() {
  const from = process.env.FROM_EMAIL;
  if (!from) throw new Error("FROM_EMAIL is not set.");
  return from;
}

function replyTo() {
  return process.env.REPLY_TO_EMAIL || undefined;
}

export async function sendEmail({ to, subject, html, text, tags, headers }) {
  const resend = client();
  const payload = {
    from: fromAddress(),
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text: text || htmlToText(html),
    reply_to: replyTo(),
    tags,
    headers,
  };
  const res = await resend.emails.send(payload);
  if (res.error) {
    throw new Error(`Resend error: ${res.error.message || JSON.stringify(res.error)}`);
  }
  return res.data;
}

export async function sendBatch(emails) {
  const resend = client();
  const payload = emails.map((e) => ({
    from: fromAddress(),
    to: [e.to],
    subject: e.subject,
    html: e.html,
    text: e.text || htmlToText(e.html),
    reply_to: replyTo(),
    headers: e.headers,
  }));
  if (resend.batch?.send) {
    const res = await resend.batch.send(payload);
    if (res.error) throw new Error(`Resend batch error: ${res.error.message}`);
    return res.data;
  }
  const results = [];
  for (const e of payload) {
    results.push(await resend.emails.send(e));
  }
  return results;
}

function htmlToText(html) {
  if (!html) return "";
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>(\n)?/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
