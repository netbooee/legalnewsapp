import { createHmac, timingSafeEqual } from "node:crypto";

function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Buffer.from(s, "base64");
}

function secret() {
  const s = process.env.RELEASE_SECRET;
  if (!s || s.length < 16) {
    throw new Error("RELEASE_SECRET env var missing or too short.");
  }
  return s;
}

export function signToken(payload, { ttlSeconds = 60 * 60 * 72 } = {}) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const encoded = b64url(JSON.stringify(body));
  const sig = b64url(createHmac("sha256", secret()).update(encoded).digest());
  return `${encoded}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { ok: false, reason: "malformed" };
  }
  const [encoded, sig] = token.split(".");
  const expected = b64url(createHmac("sha256", secret()).update(encoded).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "bad-signature" };
  }
  let payload;
  try {
    payload = JSON.parse(fromB64url(encoded).toString("utf8"));
  } catch {
    return { ok: false, reason: "bad-payload" };
  }
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true, payload };
}
